using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using LibHub.Application.Common.Interfaces;
using LibHub.Application.Features.Books;
using LibHub.Application.Features.Fines;
using LibHub.Application.Features.Loans;
using LibHub.Application.Features.Readers;
using LibHub.Domain.Common;
using LibHub.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Testcontainers.PostgreSql;

namespace LibHub.API.IntegrationTests;

public sealed class LibHubApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private PostgreSqlContainer? _postgresContainer;
    private string _connectionString = string.Empty;
    private bool _usingLocalFallback;
    private string? _localDbName;

    static LibHubApiFactory()
    {
        // Secret không còn nằm trong source: test tự cấp khóa riêng qua biến môi trường
        // (WebApplication.CreateBuilder luôn nạp biến môi trường trước khi AddInfrastructure đọc cấu hình).
        SetEnvIfMissing("Jwt__SecretKey", "Integration-Test-Jwt-Secret-Key-Long-Enough-2026!");
        SetEnvIfMissing("QrSecurity__SecretKey", "Integration-Test-Qr-Secret-Key-Long-Enough-2026!");
    }

    private static void SetEnvIfMissing(string name, string value)
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable(name)))
        {
            Environment.SetEnvironmentVariable(name, value);
        }
    }

    public bool IsDatabaseAvailable { get; private set; }
    public string? UnavailableReason { get; private set; }

    public async Task InitializeAsync()
    {
        var envConn = Environment.GetEnvironmentVariable("TEST_POSTGRES_CONNECTION_STRING");
        if (!string.IsNullOrWhiteSpace(envConn))
        {
            _connectionString = envConn;
            IsDatabaseAvailable = true;
            return;
        }

        try
        {
            _postgresContainer = new PostgreSqlBuilder("postgres:18-alpine")
                .WithDatabase("libhub_test")
                .WithUsername("postgres")
                .WithPassword("postgres")
                .Build();

            await _postgresContainer.StartAsync();
            _connectionString = _postgresContainer.GetConnectionString();
            IsDatabaseAvailable = true;
        }
        catch (Exception dockerEx)
        {
            // Fallback sang PostgreSQL local nếu Docker Desktop chưa được khởi chạy
            _localDbName = $"libhub_test_{Guid.NewGuid():N}"[..24];
            var baseConn = "Host=localhost;Port=5432;Username=postgres;Password=postgres";
            try
            {
                await using var conn = new NpgsqlConnection($"{baseConn};Database=postgres");
                await conn.OpenAsync();
                await using var cmd = conn.CreateCommand();
                cmd.CommandText = $"CREATE DATABASE \"{_localDbName}\";";
                await cmd.ExecuteNonQueryAsync();

                _connectionString = $"{baseConn};Database={_localDbName}";
                _usingLocalFallback = true;
                IsDatabaseAvailable = true;
            }
            catch (Exception pgEx)
            {
                UnavailableReason = $"Docker unavailable ({dockerEx.Message}); Local PostgreSQL unavailable ({pgEx.Message})";
                IsDatabaseAvailable = false;
            }
        }
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.ConfigureServices(services =>
        {
            if (!IsDatabaseAvailable)
            {
                return;
            }

            var descriptor = services.SingleOrDefault(d => d.ServiceType == typeof(DbContextOptions<ApplicationDbContext>));
            if (descriptor is not null)
            {
                services.Remove(descriptor);
            }

            services.AddDbContext<ApplicationDbContext>(options =>
                options.UseNpgsql(_connectionString, npgsql =>
                    npgsql.MigrationsAssembly(typeof(ApplicationDbContext).Assembly.FullName)));
        });
    }

    public async Task SeedAsync()
    {
        if (!IsDatabaseAvailable) return;
        await DataSeeder.SeedAsync(Services);
    }

    public new async Task DisposeAsync()
    {
        await base.DisposeAsync();

        if (_postgresContainer is not null)
        {
            await _postgresContainer.DisposeAsync();
        }
        else if (_usingLocalFallback && !string.IsNullOrWhiteSpace(_localDbName))
        {
            try
            {
                await using var conn = new NpgsqlConnection("Host=localhost;Port=5432;Username=postgres;Password=postgres;Database=postgres");
                await conn.OpenAsync();
                await using var cmd = conn.CreateCommand();
                cmd.CommandText = $"""
                    SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '{_localDbName}' AND pid <> pg_backend_pid();
                    DROP DATABASE IF EXISTS "{_localDbName}";
                    """;
                await cmd.ExecuteNonQueryAsync();
            }
            catch
            {
                // Ignore cleanup failure
            }
        }
    }
}

public sealed class LibHubApiTests(LibHubApiFactory factory) : IClassFixture<LibHubApiFactory>
{
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    private async Task<HttpClient> CreateClientWithLoginAsync(string username, string password)
    {
        var client = factory.CreateClient();
        var loginResp = await client.PostAsJsonAsync("/api/v1/auth/login", new { username, password });
        loginResp.StatusCode.Should().Be(HttpStatusCode.OK);
        var auth = await loginResp.Content.ReadFromJsonAsync<AuthResponseDto>(JsonOpts);
        auth.Should().NotBeNull();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth!.AccessToken);
        return client;
    }

    private static async Task<string?> ReadErrorCodeAsync(HttpResponseMessage response)
    {
        using var doc = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync());
        return doc.RootElement.TryGetProperty("errorCode", out var codeEl) ? codeEl.GetString() : null;
    }

    private void EnsureDbAvailable()
    {
        if (!factory.IsDatabaseAvailable)
        {
            Assert.Fail($"PostgreSQL (Docker Testcontainers hoặc Local PostgreSQL) không khả dụng: {factory.UnavailableReason}");
        }
    }

    [Fact]
    public async Task RbacAndIdor_ShouldEnforceRoleAndOwnershipBoundaries()
    {
        EnsureDbAvailable();

        await factory.SeedAsync();

        var readerClient = await CreateClientWithLoginAsync("sv2026001", "Reader@123");
        var adminClient = await CreateClientWithLoginAsync("admin", "Admin@123");
        var librarianClient = await CreateClientWithLoginAsync("librarian", "Lib@12345");

        // Reader cannot create book
        var createBookResp = await readerClient.PostAsJsonAsync("/api/v1/books", new
        {
            isbn = "978-9999999999",
            title = "Unauthorized Book",
            authorId = Guid.Parse("11111111-1111-1111-1111-111111111101"),
            categoryId = Guid.Parse("22222222-2222-2222-2222-222222222201"),
            publisher = "Test",
            publishYear = 2025,
            price = 100000
        });
        createBookResp.StatusCode.Should().Be(HttpStatusCode.Forbidden);

        // Admin cannot create loan (Librarian only)
        var adminLoanResp = await adminClient.PostAsJsonAsync("/api/v1/loans", new
        {
            cardNumber = "LIB20260001",
            copyCodes = new[] { "BK001-C02" }
        });
        adminLoanResp.StatusCode.Should().Be(HttpStatusCode.Forbidden);

        // IDOR: Reader 1 cannot renew Reader 2's loan item
        var allLoans = await librarianClient.GetFromJsonAsync<List<LoanDetailDto>>("/api/v1/loans", JsonOpts);
        var reader2Item = allLoans!
            .First(l => l.CardNumber == "LIB20260002")
            .Items.First();

        var idorResp = await readerClient.PostAsync($"/api/v1/loan-items/{reader2Item.Id}/renew", null);
        idorResp.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task DynamicQr_BorrowAndReplayProtection_ShouldEnforceQT09()
    {
        EnsureDbAvailable();

        await factory.SeedAsync();

        var readerClient = await CreateClientWithLoginAsync("sv2026001", "Reader@123");
        var librarianClient = await CreateClientWithLoginAsync("librarian", "Lib@12345");

        // Reader gets dynamic QR
        var qrResp = await readerClient.GetFromJsonAsync<DynamicQrDto>("/api/v1/readers/me/qr-code", JsonOpts);
        qrResp.Should().NotBeNull();
        qrResp!.CardNumber.Should().Be("LIB20260001");

        // Librarian scans QR to borrow BK001-C02
        var borrowResp = await librarianClient.PostAsJsonAsync("/api/v1/loans", new
        {
            qrPayload = qrResp.QrPayload,
            copyCodes = new[] { "BK001-C02" },
            note = "Test QR borrow"
        });
        borrowResp.StatusCode.Should().Be(HttpStatusCode.Created);

        // Replay same QR payload -> ERR_QR_ALREADY_USED (422)
        var replayResp = await librarianClient.PostAsJsonAsync("/api/v1/loans", new
        {
            qrPayload = qrResp.QrPayload,
            copyCodes = new[] { "BK001-C03" }
        });
        replayResp.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await ReadErrorCodeAsync(replayResp)).Should().Be(DomainErrorCodes.QrAlreadyUsed);
    }

    [Fact]
    public async Task ConcurrentBorrowSameCopy_ShouldAllowOnlyOneSuccess()
    {
        EnsureDbAvailable();

        await factory.SeedAsync();

        var lib1 = await CreateClientWithLoginAsync("librarian", "Lib@12345");
        var lib2 = await CreateClientWithLoginAsync("librarian", "Lib@12345");

        var t1 = lib1.PostAsJsonAsync("/api/v1/loans", new
        {
            cardNumber = "LIB20260001",
            copyCodes = new[] { "BK004-C01" }
        });
        var t2 = lib2.PostAsJsonAsync("/api/v1/loans", new
        {
            cardNumber = "LIB20260001",
            copyCodes = new[] { "BK004-C01" }
        });

        var responses = await Task.WhenAll(t1, t2);
        var statuses = responses.Select(r => r.StatusCode).ToList();

        statuses.Count(s => s == HttpStatusCode.Created).Should().Be(1);
        statuses.Count(s => s is HttpStatusCode.UnprocessableEntity or HttpStatusCode.Conflict).Should().Be(1);
    }

    [Fact]
    public async Task FinesAndReturnIdempotency_ShouldEnforceQT05AndQT11()
    {
        EnsureDbAvailable();

        await factory.SeedAsync();

        var librarianClient = await CreateClientWithLoginAsync("librarian", "Lib@12345");

        // Reader 2 (LIB20260002) has seeded unpaid fine -> blocked from borrowing (QT05)
        var blockedBorrow = await librarianClient.PostAsJsonAsync("/api/v1/loans", new
        {
            cardNumber = "LIB20260002",
            copyCodes = new[] { "BK003-C02" }
        });
        blockedBorrow.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await ReadErrorCodeAsync(blockedBorrow)).Should().Be(DomainErrorCodes.UnpaidFines);

        // Return Reader 2's overdue copy BK002-C01 -> 200 OK
        var returnResp = await librarianClient.PostAsJsonAsync("/api/v1/loans/return", new
        {
            copyCode = "BK002-C01",
            condition = "Normal"
        });
        returnResp.StatusCode.Should().Be(HttpStatusCode.OK);
        var returnResult = await returnResp.Content.ReadFromJsonAsync<ReturnResultDto>(JsonOpts);
        returnResult!.LoanItem.Status.Should().Be("Returned");
        returnResult.GeneratedFine.Should().NotBeNull();
        returnResult.AssignedReservation.Should().NotBeNull(); // Seeded reservation for book2

        // Second return on same copy -> QT11 ERR_ALREADY_RETURNED (422)
        var duplicateReturn = await librarianClient.PostAsJsonAsync("/api/v1/loans/return", new
        {
            copyCode = "BK002-C01",
            condition = "Normal"
        });
        duplicateReturn.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await ReadErrorCodeAsync(duplicateReturn)).Should().Be(DomainErrorCodes.AlreadyReturned);

        // Pay all unpaid fines for LIB20260002
        var fines = await librarianClient.GetFromJsonAsync<List<FineDto>>("/api/v1/fines?status=Unpaid&search=LIB20260002", JsonOpts);
        foreach (var fine in fines!)
        {
            var payResp = await librarianClient.PostAsync($"/api/v1/fines/{fine.Id}/pay", null);
            payResp.StatusCode.Should().Be(HttpStatusCode.OK);
        }

        // Now Reader 2 can borrow BK003-C02
        var allowedBorrow = await librarianClient.PostAsJsonAsync("/api/v1/loans", new
        {
            cardNumber = "LIB20260002",
            copyCodes = new[] { "BK003-C02" }
        });
        allowedBorrow.StatusCode.Should().Be(HttpStatusCode.Created);
    }

    [Fact]
    public async Task DeleteBookInUse_ShouldReturn422PerQT10()
    {
        EnsureDbAvailable();

        await factory.SeedAsync();

        var librarianClient = await CreateClientWithLoginAsync("librarian", "Lib@12345");
        // Book 1 has borrowed copy BK001-C01
        var delResp = await librarianClient.DeleteAsync("/api/v1/books/33333333-3333-3333-3333-333333333301");
        delResp.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await ReadErrorCodeAsync(delResp)).Should().Be(DomainErrorCodes.BookInUse);
    }
}
