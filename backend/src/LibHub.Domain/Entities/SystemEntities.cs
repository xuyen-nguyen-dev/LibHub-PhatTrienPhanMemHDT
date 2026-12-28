using LibHub.Domain.Common;
using LibHub.Domain.Enums;

namespace LibHub.Domain.Entities;

public class Notification : BaseEntity
{
    public Guid UserId { get; private set; }
    public string Title { get; private set; } = string.Empty;
    public string Message { get; private set; } = string.Empty;
    public NotificationType Type { get; private set; }
    public bool IsRead { get; private set; }
    public DateTime CreatedAt { get; private set; }

    private Notification() { }

    public Notification(Guid userId, string title, string message, NotificationType type, DateTime utcNow, bool isRead = false)
    {
        UserId = userId;
        Title = title.Trim();
        Message = message.Trim();
        Type = type;
        IsRead = isRead;
        CreatedAt = utcNow;
    }

    public Notification(Guid id, Guid userId, string title, string message, NotificationType type, bool isRead, DateTime createdAt)
        : this(userId, title, message, type, createdAt, isRead)
    {
        Id = id;
    }

    public void MarkRead() => IsRead = true;
}

public class SystemSetting
{
    public string Key { get; private set; } = string.Empty;
    public string Value { get; private set; } = string.Empty;
    public string Description { get; private set; } = string.Empty;

    private SystemSetting() { }

    public SystemSetting(string key, string value, string description)
    {
        Key = key;
        Value = value;
        Description = description;
    }

    public void UpdateValue(string value) => Value = value;
}

public class RefreshToken : BaseEntity
{
    public Guid UserId { get; private set; }
    public string TokenHash { get; private set; } = string.Empty;
    public DateTime CreatedAt { get; private set; }
    public DateTime ExpiresAt { get; private set; }
    public DateTime? RevokedAt { get; private set; }
    public string? ReplacedByTokenHash { get; private set; }

    private RefreshToken() { }

    public RefreshToken(Guid userId, string tokenHash, DateTime createdAt, DateTime expiresAt)
    {
        UserId = userId;
        TokenHash = tokenHash;
        CreatedAt = createdAt;
        ExpiresAt = expiresAt;
    }

    public bool IsRevoked => RevokedAt.HasValue;
    public bool IsExpired(DateTime utcNow) => utcNow >= ExpiresAt;
    public bool IsActive(DateTime utcNow) => !IsRevoked && !IsExpired(utcNow);

    public void Revoke(DateTime utcNow, string? replacedByTokenHash = null)
    {
        RevokedAt = utcNow;
        ReplacedByTokenHash = replacedByTokenHash;
    }
}
