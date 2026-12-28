using LibHub.Domain.Common;

namespace LibHub.Domain.ValueObjects;

public sealed record QrPayload(string CardNumber, long UnixTimestamp, string Nonce, string Signature)
{
    public string Format() => $"{CardNumber}.{UnixTimestamp}.{Nonce}.{Signature}";

    public static QrPayload Parse(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            throw new DomainRuleException(DomainErrorCodes.InvalidQr, "Mã QR không được để trống.");
        }

        var parts = raw.Trim().Split('.');
        if (parts.Length != 4 ||
            string.IsNullOrWhiteSpace(parts[0]) ||
            !long.TryParse(parts[1], out var ts) ||
            string.IsNullOrWhiteSpace(parts[2]) ||
            string.IsNullOrWhiteSpace(parts[3]))
        {
            throw new DomainRuleException(DomainErrorCodes.InvalidQr, "Định dạng mã QR không hợp lệ.");
        }

        return new QrPayload(parts[0], ts, parts[2], parts[3]);
    }
}
