using System.Security.Cryptography;
using System.Text;
using LibHub.Application.Common.Interfaces;
using LibHub.Domain.Common;
using LibHub.Domain.Interfaces;
using LibHub.Domain.ValueObjects;
using Microsoft.Extensions.Options;

namespace LibHub.Infrastructure.Security;

public sealed class QrSecurityOptions
{
    public const string SectionName = "QrSecurity";
    public string SecretKey { get; set; } = string.Empty;
}

public sealed class HmacQrTokenSigner(
    IOptions<QrSecurityOptions> options,
    ICacheService cache,
    IDateTimeProvider clock)
    : IQrTokenSigner, IQrValidationService
{
    private readonly byte[] _secretBytes = Encoding.UTF8.GetBytes(options.Value.SecretKey);

    public (string Payload, DateTime ExpiresAt) GenerateToken(string cardNumber, DateTime utcNow, int ttlSeconds)
    {
        var unixTs = new DateTimeOffset(utcNow).ToUnixTimeSeconds();
        var nonce = Convert.ToHexString(RandomNumberGenerator.GetBytes(4)).ToLowerInvariant();
        var signature = ComputeSignature(cardNumber, unixTs, nonce);
        var payload = new QrPayload(cardNumber, unixTs, nonce, signature).Format();
        return (payload, utcNow.AddSeconds(ttlSeconds));
    }

    public string ComputeSignature(string cardNumber, long unixTimestamp, string nonce)
    {
        var message = $"{cardNumber}.{unixTimestamp}.{nonce}";
        using var hmac = new HMACSHA256(_secretBytes);
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(message));
        return Convert.ToHexString(hash).ToLowerInvariant()[..24];
    }

    public bool VerifySignature(string cardNumber, long unixTimestamp, string nonce, string signature)
    {
        var expected = ComputeSignature(cardNumber, unixTimestamp, nonce);
        var expectedBytes = Encoding.UTF8.GetBytes(expected);
        var actualBytes = Encoding.UTF8.GetBytes(signature.Trim().ToLowerInvariant());

        return expectedBytes.Length == actualBytes.Length &&
               CryptographicOperations.FixedTimeEquals(expectedBytes, actualBytes);
    }

    /// <summary>
    /// QT09: Xác thực định dạng, chữ ký HMAC-SHA256, cửa sổ thời gian <= ttlSeconds (60s) và Nonce chống replay.
    /// </summary>
    public string ValidateAndExtractCardNumber(string rawQrPayload, int ttlSeconds)
    {
        var parsed = QrPayload.Parse(rawQrPayload);

        if (!VerifySignature(parsed.CardNumber, parsed.UnixTimestamp, parsed.Nonce, parsed.Signature))
        {
            throw new DomainRuleException(DomainErrorCodes.InvalidQr, "Chữ ký mã QR động không hợp lệ.");
        }

        var nowUnix = new DateTimeOffset(clock.UtcNow).ToUnixTimeSeconds();
        if (Math.Abs(nowUnix - parsed.UnixTimestamp) > ttlSeconds)
        {
            throw new DomainRuleException(DomainErrorCodes.QrExpired, "Mã QR động đã hết hạn (quá 60 giây). Vui lòng làm mới mã QR.");
        }

        var nonceCacheKey = $"qr:nonce:{parsed.Nonce}";
        if (!cache.TryAddNonce(nonceCacheKey, TimeSpan.FromSeconds(ttlSeconds + 5)))
        {
            throw new DomainRuleException(DomainErrorCodes.QrAlreadyUsed, "Mã QR này đã được sử dụng trước đó (chống quét lặp lại).");
        }

        return parsed.CardNumber;
    }
}
