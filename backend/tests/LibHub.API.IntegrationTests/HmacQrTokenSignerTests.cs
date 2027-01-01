using FluentAssertions;
using LibHub.Domain.Common;
using LibHub.Domain.Interfaces;
using LibHub.Infrastructure.Security;
using LibHub.Infrastructure.Services;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;

namespace LibHub.API.IntegrationTests;

public sealed class HmacQrTokenSignerTests
{
    private sealed class MutableDateTimeProvider(DateTime initial) : IDateTimeProvider
    {
        public DateTime UtcNow { get; set; } = initial;
    }

    private static (HmacQrTokenSigner Signer, MutableDateTimeProvider Clock) CreateSigner(DateTime initialUtc)
    {
        var clock = new MutableDateTimeProvider(initialUtc);
        var cache = new MemoryCacheService(new MemoryCache(new MemoryCacheOptions()));
        var options = Options.Create(new QrSecurityOptions { SecretKey = "Unit-Test-Secret-Key-Long-Enough-2026!" });
        return (new HmacQrTokenSigner(options, cache, clock), clock);
    }

    [Fact]
    public void ValidateQrToken_Within60Seconds_ReturnsCardNumber()
    {
        var t0 = new DateTime(2026, 12, 1, 10, 0, 0, DateTimeKind.Utc);
        var (signer, clock) = CreateSigner(t0);

        var (payload, _) = signer.GenerateToken("LIB20260001", t0, ttlSeconds: 60);
        clock.UtcNow = t0.AddSeconds(59);

        var cardNumber = signer.ValidateAndExtractCardNumber(payload, ttlSeconds: 60);
        cardNumber.Should().Be("LIB20260001");
    }

    [Fact]
    public void ValidateQrToken_AtSecond61_ThrowsQrExpired()
    {
        var t0 = new DateTime(2026, 12, 1, 10, 0, 0, DateTimeKind.Utc);
        var (signer, clock) = CreateSigner(t0);

        var (payload, _) = signer.GenerateToken("LIB20260001", t0, ttlSeconds: 60);
        clock.UtcNow = t0.AddSeconds(61);

        var act = () => signer.ValidateAndExtractCardNumber(payload, ttlSeconds: 60);

        act.Should().Throw<DomainRuleException>()
            .Which.ErrorCode.Should().Be(DomainErrorCodes.QrExpired);
    }

    [Fact]
    public void ValidateQrToken_WhenReused_ThrowsQrAlreadyUsed()
    {
        var t0 = new DateTime(2026, 12, 1, 10, 0, 0, DateTimeKind.Utc);
        var (signer, _) = CreateSigner(t0);

        var (payload, _) = signer.GenerateToken("LIB20260001", t0, ttlSeconds: 60);
        signer.ValidateAndExtractCardNumber(payload, ttlSeconds: 60).Should().Be("LIB20260001");

        var act = () => signer.ValidateAndExtractCardNumber(payload, ttlSeconds: 60);

        act.Should().Throw<DomainRuleException>()
            .Which.ErrorCode.Should().Be(DomainErrorCodes.QrAlreadyUsed);
    }

    [Fact]
    public void ValidateQrToken_WhenTamperedSignature_ThrowsInvalidQr()
    {
        var t0 = new DateTime(2026, 12, 1, 10, 0, 0, DateTimeKind.Utc);
        var (signer, _) = CreateSigner(t0);

        var (payload, _) = signer.GenerateToken("LIB20260001", t0, ttlSeconds: 60);
        var parts = payload.Split('.');
        var tampered = $"{parts[0]}.{parts[1]}.{parts[2]}.000000000000000000000000";

        var act = () => signer.ValidateAndExtractCardNumber(tampered, ttlSeconds: 60);

        act.Should().Throw<DomainRuleException>()
            .Which.ErrorCode.Should().Be(DomainErrorCodes.InvalidQr);
    }
}
