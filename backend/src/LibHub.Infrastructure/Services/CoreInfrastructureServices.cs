using System.Globalization;
using System.Net.Http.Json;
using System.Text.Json;
using LibHub.Application.Common.Interfaces;
using LibHub.Domain.Entities;
using LibHub.Domain.Enums;
using LibHub.Domain.Interfaces;
using LibHub.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace LibHub.Infrastructure.Services;

public sealed class DateTimeProvider : IDateTimeProvider
{
    public DateTime UtcNow => DateTime.UtcNow;
}

public sealed class MemoryCacheService(IMemoryCache memoryCache) : ICacheService
{
    private static readonly object NonceLock = new();

    public T? Get<T>(string key) => memoryCache.TryGetValue(key, out T? value) ? value : default;

    public void Set<T>(string key, T value, TimeSpan ttl) =>
        memoryCache.Set(key, value, ttl);

    public void Remove(string key) => memoryCache.Remove(key);

    public bool TryAddNonce(string key, TimeSpan ttl)
    {
        lock (NonceLock)
        {
            if (memoryCache.TryGetValue(key, out _))
            {
                return false;
            }

            memoryCache.Set(key, true, ttl);
            return true;
        }
    }
}

public sealed class SystemSettingsProvider(
    ApplicationDbContext db,
    ICacheService cache) : ISystemSettingsProvider
{
    private const string CacheKey = "system:settings";

    public async Task<SystemSettingsDto> GetSettingsAsync(CancellationToken cancellationToken = default)
    {
        var cached = cache.Get<SystemSettingsDto>(CacheKey);
        if (cached is not null)
        {
            return cached;
        }

        var rows = await db.SystemSettings
            .AsNoTracking()
            .ToDictionaryAsync(s => s.Key, s => s.Value, cancellationToken);

        int GetInt(string key, int fallback) =>
            rows.TryGetValue(key, out var raw) && int.TryParse(raw, out var v) ? v : fallback;

        decimal GetDecimal(string key, decimal fallback) =>
            rows.TryGetValue(key, out var raw) && decimal.TryParse(raw, CultureInfo.InvariantCulture, out var v) ? v : fallback;

        double GetDouble(string key, double fallback) =>
            rows.TryGetValue(key, out var raw) && double.TryParse(raw, CultureInfo.InvariantCulture, out var v) ? v : fallback;

        var dto = new SystemSettingsDto(
            GetInt("MaxBooksPerReader", 5),
            GetInt("DefaultLoanDays", 14),
            GetInt("MaxRenewals", 2),
            GetDecimal("FinePerDay", 2000m),
            GetDouble("LostFineFactor", 1.5),
            GetDouble("DamagedFineFactor", 0.5),
            GetInt("QrTtlSeconds", 60),
            GetInt("ReservationHoldHours", 48));

        cache.Set(CacheKey, dto, TimeSpan.FromMinutes(60));
        return dto;
    }

    public async Task<SystemSettingsDto> UpdateSettingsAsync(SystemSettingsDto settings, CancellationToken cancellationToken = default)
    {
        var entries = new (string Key, string Value, string Description)[]
        {
            ("MaxBooksPerReader", settings.MaxBooksPerReader.ToString(CultureInfo.InvariantCulture), "Số sách tối đa được mượn đồng thời (QT01)"),
            ("DefaultLoanDays", settings.DefaultLoanDays.ToString(CultureInfo.InvariantCulture), "Số ngày mượn mặc định (QT03)"),
            ("MaxRenewals", settings.MaxRenewals.ToString(CultureInfo.InvariantCulture), "Số lần gia hạn tối đa mỗi cuốn (QT03)"),
            ("FinePerDay", settings.FinePerDay.ToString(CultureInfo.InvariantCulture), "Mức phạt trễ hạn mỗi ngày (VNĐ - QT04)"),
            ("LostFineFactor", settings.LostFineFactor.ToString(CultureInfo.InvariantCulture), "Hệ số phạt mất sách (QT07)"),
            ("DamagedFineFactor", settings.DamagedFineFactor.ToString(CultureInfo.InvariantCulture), "Hệ số phạt làm hỏng sách (QT07)"),
            ("QrTtlSeconds", settings.QrTtlSeconds.ToString(CultureInfo.InvariantCulture), "Thời gian sống mã QR động (giây - QT09)"),
            ("ReservationHoldHours", settings.ReservationHoldHours.ToString(CultureInfo.InvariantCulture), "Thời gian giữ chỗ đặt trước (giờ - QT08)")
        };

        var existing = await db.SystemSettings.ToDictionaryAsync(s => s.Key, cancellationToken);
        foreach (var (key, value, desc) in entries)
        {
            if (existing.TryGetValue(key, out var row))
            {
                row.UpdateValue(value);
            }
            else
            {
                db.SystemSettings.Add(new SystemSetting(key, value, desc));
            }
        }

        await db.SaveChangesAsync(cancellationToken);
        cache.Remove(CacheKey);
        return settings;
    }
}

public sealed class SmtpEmailService(ILogger<SmtpEmailService> logger) : IEmailService
{
    public Task SendEmailAsync(string toEmail, string subject, string body, CancellationToken cancellationToken = default)
    {
        logger.LogInformation("[Email Dispatch] To={ToEmail}, Subject={Subject}", toEmail, subject);
        return Task.CompletedTask;
    }
}

public sealed class LlmBookAdvisorService(
    ApplicationDbContext db,
    IHttpClientFactory httpClientFactory,
    IConfiguration configuration,
    ILogger<LlmBookAdvisorService> logger) : ILlmBookAdvisorService
{
    private const string GeminiEndpoint =
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

    public async Task<AdvisorRecommendResponseDto> RecommendAsync(
        string prompt,
        IReadOnlyList<AdvisorHistoryMessageDto> history,
        CancellationToken cancellationToken = default)
    {
        var catalog = await db.Books
            .AsNoTracking()
            .Where(b => !b.IsDeleted)
            .Select(b => new
            {
                Id = b.Id.ToString(),
                Code = b.Isbn,
                b.Title,
                AuthorName = b.Author.Name,
                CategoryName = b.Category.Name,
                b.Description,
                TotalCopies = b.Copies.Count,
                AvailableCopies = b.Copies.Count(c => c.Status == BookCopyStatus.Available),
                Status = b.Copies.Count(c => c.Status == BookCopyStatus.Available) > 0
                    ? "Còn sách"
                    : "Hết sách"
            })
            .ToListAsync(cancellationToken);

        var tokens = prompt.ToLowerInvariant()
            .Split([' ', ',', '.', '?', '!', ';', ':', '\n', '\r'], StringSplitOptions.RemoveEmptyEntries)
            .Where(t => t.Length >= 2)
            .Distinct()
            .ToList();

        var scored = catalog.Select(b =>
        {
            var haystack = $"{b.Title} {b.AuthorName} {b.CategoryName} {b.Description}".ToLowerInvariant();
            var matchCount = tokens.Count(t => haystack.Contains(t));
            var score = matchCount * 10 + (b.AvailableCopies > 0 ? 2 : 0);
            return new { Book = b, MatchCount = matchCount, Score = score };
        })
        .OrderByDescending(x => x.Score)
        .ThenByDescending(x => x.Book.AvailableCopies)
        .Take(3)
        .ToList();

        var recommended = scored
            .Where(x => x.MatchCount > 0)
            .Select(x => new RecommendedBookDto(
                x.Book.Id,
                x.Book.Title,
                x.Book.AuthorName,
                x.Book.CategoryName,
                x.Book.AvailableCopies,
                x.Book.TotalCopies,
                $"Phù hợp với từ khóa trong yêu cầu của bạn (thể loại {x.Book.CategoryName})."))
            .ToList();

        var apiKey = configuration["GEMINI_API_KEY"];

        if (!string.IsNullOrWhiteSpace(apiKey))
        {
            try
            {
                var client = httpClientFactory.CreateClient("AiAdvisor");
                client.Timeout = TimeSpan.FromSeconds(20);
                client.DefaultRequestHeaders.Remove("x-goog-api-key");
                client.DefaultRequestHeaders.Add("x-goog-api-key", apiKey);

                var catalogJson = JsonSerializer.Serialize(
                    catalog,
                    new JsonSerializerOptions
                    {
                        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
                    });
                var systemInstruction = $$"""
                    Bạn là nhân viên tư vấn thư viện thân thiện, nhiệt tình và chuyên nghiệp.
                    Luôn trả lời bằng tiếng Việt, ngắn gọn, dùng gạch đầu dòng khi trình bày nhiều ý.
                    Nếu người dùng chào hỏi (ví dụ "hello", "hi"), hãy chào lại tự nhiên và hỏi người dùng muốn tìm thể loại sách nào.
                    Khi người dùng tìm sách, CHỈ gợi ý các cuốn có trong danh mục JSON bên dưới.
                    Tuyệt đối không tự bịa ra sách, tác giả hoặc thể loại bên ngoài danh mục.
                    Nếu không có sách phù hợp, hãy báo khéo và gợi ý các thể loại khác đang có trong thư viện.
                    Nếu người dùng hỏi ngoài phạm vi thư viện, hãy lịch sự hướng họ quay lại tìm sách trong danh mục.

                    DANH MỤC SÁCH THƯ VIỆN (nguồn dữ liệu duy nhất):
                    {{catalogJson}}
                    """;

                var contents = history
                    .Where(message => message.Role is "user" or "assistant")
                    .Select(message => new
                    {
                        role = message.Role == "assistant" ? "model" : "user",
                        parts = new[] { new { text = message.Text } }
                    })
                    .Cast<object>()
                    .ToList();
                contents.Add(new
                {
                    role = "user",
                    parts = new[] { new { text = prompt } }
                });

                var payload = new
                {
                    systemInstruction = new
                    {
                        parts = new[] { new { text = systemInstruction } }
                    },
                    contents,
                    generationConfig = new
                    {
                        temperature = 0.4
                    }
                };

                using var response = await client.PostAsJsonAsync(GeminiEndpoint, payload, cancellationToken);
                if (response.IsSuccessStatusCode)
                {
                    using var doc = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync(cancellationToken), cancellationToken: cancellationToken);
                    var content = GetGeminiText(doc.RootElement);

                    if (!string.IsNullOrWhiteSpace(content))
                    {
                        return new AdvisorRecommendResponseDto(content, false, recommended);
                    }
                }

                logger.LogWarning(
                    "Gemini returned an unsuccessful response or no text. StatusCode={StatusCode}",
                    response.StatusCode);
            }
            catch (HttpRequestException ex)
            {
                logger.LogWarning(ex, "Gemini request failed, using deterministic catalog fallback.");
            }
            catch (JsonException ex)
            {
                logger.LogWarning(ex, "Gemini response parsing failed, using deterministic catalog fallback.");
            }
        }
        else
        {
            logger.LogWarning("GEMINI_API_KEY is not configured, using deterministic catalog fallback.");
        }

        var fallbackAnswer = recommended.Count > 0
            ? $"Dựa trên kho sách hiện có của thư viện LibHub cho chủ đề \"{prompt}\", tôi gợi ý {recommended.Count} đầu sách phù hợp nhất bên dưới (chế độ tra cứu nội bộ):"
            : $"Hiện chưa tìm thấy đầu sách phù hợp trong danh mục thư viện. Các thể loại đang có: {string.Join(", ", catalog.Select(x => x.CategoryName).Distinct().OrderBy(x => x))}.";

        return new AdvisorRecommendResponseDto(fallbackAnswer, true, recommended);
    }

    private static string? GetGeminiText(JsonElement root)
    {
        if (!root.TryGetProperty("candidates", out var candidates) ||
            candidates.ValueKind != JsonValueKind.Array ||
            candidates.GetArrayLength() == 0)
        {
            return null;
        }

        var candidate = candidates[0];
        if (!candidate.TryGetProperty("content", out var content) ||
            !content.TryGetProperty("parts", out var parts) ||
            parts.ValueKind != JsonValueKind.Array ||
            parts.GetArrayLength() == 0)
        {
            return null;
        }

        var text = parts[0].TryGetProperty("text", out var textElement)
            ? textElement.GetString()
            : null;
        return string.IsNullOrWhiteSpace(text) ? null : text;
    }
}