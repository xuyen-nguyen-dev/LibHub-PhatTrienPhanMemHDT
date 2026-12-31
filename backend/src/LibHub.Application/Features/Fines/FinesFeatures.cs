using LibHub.Application.Common.Interfaces;
using LibHub.Domain.Common;
using LibHub.Domain.Enums;
using LibHub.Domain.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace LibHub.Application.Features.Fines;

public sealed record FineDto(
    string Id,
    string ReaderId,
    string ReaderName,
    string CardNumber,
    string LoanItemId,
    string BookTitle,
    string CopyCode,
    string Reason,
    decimal Amount,
    string Status,
    DateTime CreatedAt,
    DateTime? PaidAt,
    string? CollectedByName);

internal static class FineProjectionHelper
{
    public static async Task<IReadOnlyList<FineDto>> ProjectFinesAsync(
        IQueryable<Domain.Entities.Fine> query,
        IIdentityService identityService,
        CancellationToken cancellationToken)
    {
        var raw = await query
            .OrderByDescending(f => f.CreatedAt)
            .Select(f => new
            {
                f.Id,
                f.ReaderId,
                ReaderName = f.Reader.FullName,
                CardNumber = f.Reader.LibraryCard.CardNumber,
                f.LoanItemId,
                BookTitle = f.LoanItem.BookCopy.Book.Title,
                CopyCode = f.LoanItem.BookCopy.CopyCode,
                f.Reason,
                f.Amount,
                f.Status,
                f.CreatedAt,
                f.PaidAt,
                f.CollectedById
            })
            .ToListAsync(cancellationToken);

        var collectorIds = raw
            .Where(x => x.CollectedById.HasValue)
            .Select(x => x.CollectedById!.Value)
            .Distinct()
            .ToList();

        var collectorNames = collectorIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await identityService.GetFullNamesByIdsAsync(collectorIds, cancellationToken);

        return raw.Select(f => new FineDto(
            f.Id.ToString(),
            f.ReaderId.ToString(),
            f.ReaderName,
            f.CardNumber,
            f.LoanItemId.ToString(),
            f.BookTitle,
            f.CopyCode,
            f.Reason.ToString(),
            f.Amount,
            f.Status.ToString(),
            f.CreatedAt,
            f.PaidAt,
            f.CollectedById.HasValue && collectorNames.TryGetValue(f.CollectedById.Value, out var name) ? name : null))
            .ToList();
    }
}

public sealed record GetMyFinesQuery : IRequest<IReadOnlyList<FineDto>>;

public sealed class GetMyFinesQueryHandler(
    IApplicationDbContext db,
    ICurrentUserService currentUser,
    IIdentityService identityService)
    : IRequestHandler<GetMyFinesQuery, IReadOnlyList<FineDto>>
{
    public async Task<IReadOnlyList<FineDto>> Handle(GetMyFinesQuery request, CancellationToken cancellationToken)
    {
        var userId = currentUser.UserId ?? throw new ForbiddenAccessException();
        var reader = await db.Readers.AsNoTracking().FirstOrDefaultAsync(r => r.UserId == userId, cancellationToken)
            ?? throw new NotFoundException("Hồ sơ bạn đọc", userId);

        var query = db.Fines.AsNoTracking().Where(f => f.ReaderId == reader.Id);
        return await FineProjectionHelper.ProjectFinesAsync(query, identityService, cancellationToken);
    }
}

public sealed record GetFinesQuery(string? Status, string? Search) : IRequest<IReadOnlyList<FineDto>>;

public sealed class GetFinesQueryHandler(
    IApplicationDbContext db,
    IIdentityService identityService)
    : IRequestHandler<GetFinesQuery, IReadOnlyList<FineDto>>
{
    public async Task<IReadOnlyList<FineDto>> Handle(GetFinesQuery request, CancellationToken cancellationToken)
    {
        var query = db.Fines.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(request.Status) &&
            Enum.TryParse<FineStatus>(request.Status, true, out var statusFilter))
        {
            query = query.Where(f => f.Status == statusFilter);
        }

        if (!string.IsNullOrWhiteSpace(request.Search))
        {
            var term = request.Search.Trim().ToLower();
            query = query.Where(f =>
                f.Reader.FullName.ToLower().Contains(term) ||
                f.Reader.LibraryCard.CardNumber.ToLower().Contains(term) ||
                f.LoanItem.BookCopy.Book.Title.ToLower().Contains(term) ||
                f.LoanItem.BookCopy.CopyCode.ToLower().Contains(term));
        }

        return await FineProjectionHelper.ProjectFinesAsync(query, identityService, cancellationToken);
    }
}

public sealed record PayFineCommand(Guid FineId) : IRequest<FineDto>;

public sealed class PayFineCommandHandler(
    IApplicationDbContext db,
    ICurrentUserService currentUser,
    IIdentityService identityService,
    IDateTimeProvider clock)
    : IRequestHandler<PayFineCommand, FineDto>
{
    public async Task<FineDto> Handle(PayFineCommand request, CancellationToken cancellationToken)
    {
        var librarianId = currentUser.UserId ?? throw new ForbiddenAccessException();

        var fine = await db.Fines.FirstOrDefaultAsync(f => f.Id == request.FineId, cancellationToken)
            ?? throw new NotFoundException("Khoản phạt", request.FineId);

        fine.MarkPaid(librarianId, clock.UtcNow);
        await db.SaveChangesAsync(cancellationToken);

        var projected = await FineProjectionHelper.ProjectFinesAsync(
            db.Fines.AsNoTracking().Where(f => f.Id == fine.Id),
            identityService,
            cancellationToken);

        return projected[0];
    }
}
