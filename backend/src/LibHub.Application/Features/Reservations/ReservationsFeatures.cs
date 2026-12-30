using FluentValidation;
using LibHub.Application.Common.Interfaces;
using LibHub.Domain.Common;
using LibHub.Domain.Entities;
using LibHub.Domain.Enums;
using LibHub.Domain.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace LibHub.Application.Features.Reservations;

public sealed record ReservationDto(
    string Id,
    string BookId,
    string BookTitle,
    string BookIsbn,
    string ReaderId,
    string ReaderName,
    string CardNumber,
    string? AssignedCopyCode,
    DateTime CreatedAt,
    DateTime? HoldExpiresAt,
    string Status,
    int QueuePosition);

internal static class ReservationProjectionHelper
{
    public static async Task<IReadOnlyList<ReservationDto>> ProjectReservationsAsync(
        IApplicationDbContext db,
        IQueryable<Reservation> query,
        CancellationToken cancellationToken)
    {
        var items = await query
            .OrderBy(r => r.CreatedAt)
            .Select(r => new
            {
                r.Id,
                r.BookId,
                BookTitle = r.Book.Title,
                BookIsbn = r.Book.Isbn,
                r.ReaderId,
                ReaderName = r.Reader.FullName,
                CardNumber = r.Reader.LibraryCard.CardNumber,
                AssignedCopyCode = r.AssignedCopy != null ? r.AssignedCopy.CopyCode : null,
                r.CreatedAt,
                r.HoldExpiresAt,
                r.Status
            })
            .ToListAsync(cancellationToken);

        var bookIds = items.Select(x => x.BookId).Distinct().ToList();
        var pendingQueue = await db.Reservations
            .AsNoTracking()
            .Where(r => bookIds.Contains(r.BookId) && r.Status == ReservationStatus.Pending)
            .OrderBy(r => r.CreatedAt)
            .Select(r => new { r.Id, r.BookId })
            .ToListAsync(cancellationToken);

        var positionMap = pendingQueue
            .GroupBy(x => x.BookId)
            .SelectMany(g => g.Select((item, idx) => new { item.Id, Position = idx + 1 }))
            .ToDictionary(x => x.Id, x => x.Position);

        return items.Select(r => new ReservationDto(
            r.Id.ToString(),
            r.BookId.ToString(),
            r.BookTitle,
            r.BookIsbn,
            r.ReaderId.ToString(),
            r.ReaderName,
            r.CardNumber,
            r.AssignedCopyCode,
            r.CreatedAt,
            r.HoldExpiresAt,
            r.Status.ToString(),
            r.Status == ReservationStatus.Pending && positionMap.TryGetValue(r.Id, out var pos) ? pos : 0))
            .ToList();
    }
}

public sealed record GetMyReservationsQuery : IRequest<IReadOnlyList<ReservationDto>>;

public sealed class GetMyReservationsQueryHandler(
    IApplicationDbContext db,
    ICurrentUserService currentUser)
    : IRequestHandler<GetMyReservationsQuery, IReadOnlyList<ReservationDto>>
{
    public async Task<IReadOnlyList<ReservationDto>> Handle(GetMyReservationsQuery request, CancellationToken cancellationToken)
    {
        var userId = currentUser.UserId ?? throw new ForbiddenAccessException();
        var reader = await db.Readers.AsNoTracking().FirstOrDefaultAsync(r => r.UserId == userId, cancellationToken)
            ?? throw new NotFoundException("Hồ sơ bạn đọc", userId);

        var query = db.Reservations.AsNoTracking().Where(r => r.ReaderId == reader.Id);
        return await ReservationProjectionHelper.ProjectReservationsAsync(db, query, cancellationToken);
    }
}

public sealed record GetReservationsQuery(string? Status, string? Search) : IRequest<IReadOnlyList<ReservationDto>>;

public sealed class GetReservationsQueryHandler(IApplicationDbContext db)
    : IRequestHandler<GetReservationsQuery, IReadOnlyList<ReservationDto>>
{
    public async Task<IReadOnlyList<ReservationDto>> Handle(GetReservationsQuery request, CancellationToken cancellationToken)
    {
        var query = db.Reservations.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(request.Status) &&
            Enum.TryParse<ReservationStatus>(request.Status, true, out var statusFilter))
        {
            query = query.Where(r => r.Status == statusFilter);
        }

        if (!string.IsNullOrWhiteSpace(request.Search))
        {
            var term = request.Search.Trim().ToLower();
            query = query.Where(r =>
                r.Book.Title.ToLower().Contains(term) ||
                r.Book.Isbn.ToLower().Contains(term) ||
                r.Reader.FullName.ToLower().Contains(term) ||
                r.Reader.LibraryCard.CardNumber.ToLower().Contains(term));
        }

        return await ReservationProjectionHelper.ProjectReservationsAsync(db, query, cancellationToken);
    }
}

public sealed record CreateReservationCommand(Guid BookId) : IRequest<ReservationDto>;

public sealed class CreateReservationCommandValidator : AbstractValidator<CreateReservationCommand>
{
    public CreateReservationCommandValidator()
    {
        RuleFor(x => x.BookId).NotEmpty();
    }
}

public sealed class CreateReservationCommandHandler(
    IApplicationDbContext db,
    ICurrentUserService currentUser,
    IDateTimeProvider clock)
    : IRequestHandler<CreateReservationCommand, ReservationDto>
{
    public async Task<ReservationDto> Handle(CreateReservationCommand request, CancellationToken cancellationToken)
    {
        var userId = currentUser.UserId ?? throw new ForbiddenAccessException();
        var reader = await db.Readers
            .Include(r => r.LibraryCard)
            .FirstOrDefaultAsync(r => r.UserId == userId, cancellationToken)
            ?? throw new NotFoundException("Hồ sơ bạn đọc", userId);

        var book = await db.Books
            .Include(b => b.Copies)
            .FirstOrDefaultAsync(b => b.Id == request.BookId && !b.IsDeleted, cancellationToken)
            ?? throw new NotFoundException("Đầu sách", request.BookId);

        var availableCount = book.Copies.Count(c => c.Status == BookCopyStatus.Available);
        var hasDuplicate = await db.Reservations.AnyAsync(
            r => r.BookId == book.Id &&
                 r.ReaderId == reader.Id &&
                 (r.Status == ReservationStatus.Pending || r.Status == ReservationStatus.ReadyForPickup),
            cancellationToken);

        var reservation = Reservation.Create(book.Id, reader.Id, availableCount, hasDuplicate, clock.UtcNow);
        db.Reservations.Add(reservation);
        await db.SaveChangesAsync(cancellationToken);

        var projected = await ReservationProjectionHelper.ProjectReservationsAsync(
            db,
            db.Reservations.AsNoTracking().Where(r => r.Id == reservation.Id),
            cancellationToken);

        return projected[0];
    }
}

public sealed record CancelReservationCommand(Guid ReservationId) : IRequest;

public sealed class CancelReservationCommandHandler(
    IApplicationDbContext db,
    IUnitOfWork unitOfWork,
    ICurrentUserService currentUser,
    ISystemSettingsProvider settingsProvider,
    IDateTimeProvider clock)
    : IRequestHandler<CancelReservationCommand>
{
    public async Task Handle(CancelReservationCommand request, CancellationToken cancellationToken)
    {
        var userId = currentUser.UserId ?? throw new ForbiddenAccessException();
        var settings = await settingsProvider.GetSettingsAsync(cancellationToken);
        var now = clock.UtcNow;

        await unitOfWork.BeginTransactionAsync(cancellationToken);
        try
        {
            var reservation = await db.Reservations
                .Include(r => r.Reader)
                .Include(r => r.Book)
                .FirstOrDefaultAsync(r => r.Id == request.ReservationId, cancellationToken)
                ?? throw new NotFoundException("Yêu cầu đặt trước", request.ReservationId);

            // Chống IDOR: Reader chỉ được hủy đặt trước của chính mình
            if (string.Equals(currentUser.Role, UserRole.Reader.ToString(), StringComparison.OrdinalIgnoreCase) &&
                reservation.Reader.UserId != userId)
            {
                throw new ForbiddenAccessException("Bạn không có quyền hủy đặt trước của bạn đọc khác.");
            }

            var assignedCopyId = reservation.AssignedCopyId;
            reservation.Cancel();

            if (assignedCopyId.HasValue)
            {
                var copy = await db.BookCopies.FirstOrDefaultAsync(c => c.Id == assignedCopyId.Value, cancellationToken);
                if (copy is not null && copy.Status == BookCopyStatus.Reserved)
                {
                    // Điều phối cho người tiếp theo trong hàng chờ FIFO hoặc trả về Available
                    var next = await db.Reservations
                        .Include(r => r.Reader)
                        .Where(r => r.BookId == reservation.BookId && r.Id != reservation.Id && r.Status == ReservationStatus.Pending)
                        .OrderBy(r => r.CreatedAt)
                        .FirstOrDefaultAsync(cancellationToken);

                    if (next is not null)
                    {
                        next.AssignCopy(copy.Id, now, settings.ReservationHoldHours);
                        db.Notifications.Add(new Notification(
                            next.Reader.UserId,
                            "Sách đặt trước đã sẵn sàng",
                            $"Cuốn \"{reservation.Book.Title}\" ({copy.CopyCode}) đang được giữ cho bạn đến {next.HoldExpiresAt!.Value.ToLocalTime():HH:mm dd/MM/yyyy}.",
                            NotificationType.ReservationReady,
                            now));
                    }
                    else
                    {
                        copy.MarkAvailable();
                    }
                }
            }

            await db.SaveChangesAsync(cancellationToken);
            await unitOfWork.CommitTransactionAsync(cancellationToken);
        }
        catch
        {
            await unitOfWork.RollbackTransactionAsync(cancellationToken);
            throw;
        }
    }
}
