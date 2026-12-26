namespace LibHub.Application.Common.Interfaces;

public sealed record SystemSettingsDto(
    int MaxBooksPerReader,
    int DefaultLoanDays,
    int MaxRenewals,
    decimal FinePerDay,
    double LostFineFactor,
    double DamagedFineFactor,
    int QrTtlSeconds,
    int ReservationHoldHours);

public interface ISystemSettingsProvider
{
    Task<SystemSettingsDto> GetSettingsAsync(CancellationToken cancellationToken = default);
    Task<SystemSettingsDto> UpdateSettingsAsync(SystemSettingsDto settings, CancellationToken cancellationToken = default);
}

public sealed record RecommendedBookDto(
    string Id,
    string Title,
    string AuthorName,
    string CategoryName,
    int AvailableCopies,
    int TotalCopies,
    string Reason);

public sealed record AdvisorRecommendResponseDto(
    string Answer,
    bool IsFallbackUsed,
    IReadOnlyList<RecommendedBookDto> RecommendedBooks);

public sealed record AdvisorHistoryMessageDto(
    string Role,
    string Text);

public interface ILlmBookAdvisorService
{
    Task<AdvisorRecommendResponseDto> RecommendAsync(
        string prompt,
        IReadOnlyList<AdvisorHistoryMessageDto> history,
        CancellationToken cancellationToken = default);
}

public interface IQrValidationService
{
    string ValidateAndExtractCardNumber(string rawQrPayload, int ttlSeconds);
}
