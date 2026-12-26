namespace LibHub.Application.Common.Models;

public sealed record PaginatedList<T>(
    IReadOnlyList<T> Items,
    int Page,
    int PageSize,
    int TotalCount);
