using FluentValidation;
using LibHub.Application.Common.Interfaces;
using LibHub.Domain.Common;
using LibHub.Domain.Entities;
using LibHub.Domain.Enums;
using LibHub.Domain.Interfaces;
using LibHub.Domain.Strategies;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace LibHub.Application.Features.Loans;

public sealed record LoanItemDto(
    string Id,
    string LoanId,
    string BookId,
    string BookTitle,
    string BookCopyId,
    string CopyCode,
    DateTime DueDate,
    DateTime? ReturnDate,
    int RenewalCount,
    string Status);

public sealed record LoanDetailDto(
    string Id,
    string ReaderId,
    string ReaderName,
    string CardNumber,
    string LibrarianId,
    string LibrarianName,
    DateTime BorrowDate,
    string? Note,
    IReadOnlyList<LoanItemDto> Items);

public sealed record GeneratedFineSummaryDto(
    string Id,
    string Reason,
    decimal Amount,
    string Status);

public sealed record AssignedReservationSummaryDto(
    string ReservationId,
    string ReaderName,
    string CardNumber,
    DateTime HoldExpiresAt);

public sealed record ReturnResultDto(
    LoanItemDto LoanItem,
    GeneratedFineSummaryDto? GeneratedFine,
    AssignedReservationSummaryDto? AssignedReservation);

internal static class LoanProjectionHelper
{
    public static async Task<IReadOnlyList<LoanDetailDto>> ProjectLoansAsync(
        IQueryable<Loan> query,
        IIdentityService identityService,
        DateTime utcNow,
        CancellationToken cancellationToken)
    {
        var rawLoans = await query
            .OrderByDescending(l => l.BorrowDate)
            .Select(l => new
            {
                l.Id,
                l.ReaderId,
                ReaderName = l.Reader.FullName,
                CardNumber = l.Reader.LibraryCard.CardNumber,
                l.LibrarianId,
                l.BorrowDate,
                l.Note,
                Items = l.Items.Select(i => new
                {
                    i.Id,
                    i.LoanId,
                    BookId = i.BookCopy.BookId,
                    BookTitle = i.BookCopy.Book.Title,
                    i.BookCopyId,
                    CopyCode = i.BookCopy.CopyCode,
                    i.DueDate,
                    i.ReturnDate,
                    i.RenewalCount,
                    i.Status
                }).ToList()
            })
            .ToListAsync(cancellationToken);

        var librarianIds = rawLoans.Select(l => l.LibrarianId).Distinct().ToList();
        var librarianNames = await identityService.GetFullNamesByIdsAsync(librarianIds, cancellationToken);

        return rawLoans.Select(l => new LoanDetailDto(
            l.Id.ToString(),
            l.ReaderId.ToString(),
            l.ReaderName,
            l.CardNumber,
            l.LibrarianId.ToString(),
            librarianNames.TryGetValue(l.LibrarianId, out var libName) ? libName : "Thủ thư",
            l.BorrowDate,
            l.Note,
            l.Items.Select(i =>
            {
                var effectiveStatus = i.Status == LoanItemStatus.Borrowed && i.DueDate < utcNow
                    ? LoanItemStatus.Overdue
                    : i.Status;

                return new LoanItemDto(
                    i.Id.ToString(),
                    i.LoanId.ToString(),
                    i.BookId.ToString(),
                    i.BookTitle,
                    i.BookCopyId.ToString(),
                    i.CopyCode,
                    i.DueDate,
                    i.ReturnDate,
                    i.RenewalCount,
                    effectiveStatus.ToString());
            }).ToList()))
            .ToList();
    }
}

public sealed record GetLoansQuery(string? Search, string? Status) : IRequest<IReadOnlyList<LoanDetailDto>>;

public sealed class GetLoansQueryHandler(
    IApplicationDbContext db,
    IIdentityService identityService,
    IDateTimeProvider clock)
    : IRequestHandler<GetLoansQuery, IReadOnlyList<LoanDetailDto>>
{
    public async Task<IReadOnlyList<LoanDetailDto>> Handle(GetLoansQuery request, CancellationToken cancellationToken)
    {
        var query = db.Loans.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(request.Search))
        {
            var term = request.Search.Trim().ToLower();
            query = query.Where(l =>
                l.Reader.FullName.ToLower().Contains(term) ||
                l.Reader.LibraryCard.CardNumber.ToLower().Contains(term) ||
                l.Items.Any(i =>
                    i.BookCopy.CopyCode.ToLower().Contains(term) ||
                    i.BookCopy.Book.Title.ToLower().Contains(term)));
        }

        if (!string.IsNullOrWhiteSpace(request.Status) &&
            Enum.TryParse<LoanItemStatus>(request.Status, true, out var statusFilter))
        {
            var now = clock.UtcNow;
            if (statusFilter == LoanItemStatus.Overdue)
            {
                query = query.Where(l => l.Items.Any(i => i.Status == LoanItemStatus.Overdue || (i.Status == LoanItemStatus.Borrowed && i.DueDate < now)));
            }
            else if (statusFilter == LoanItemStatus.Borrowed)
            {
                query = query.Where(l => l.Items.Any(i => i.Status == LoanItemStatus.Borrowed && i.DueDate >= now));
            }
            else
            {
                query = query.Where(l => l.Items.Any(i => i.Status == statusFilter));
            }
        }

        return await LoanProjectionHelper.ProjectLoansAsync(query, identityService, clock.UtcNow, cancellationToken);
    }
}

public sealed record GetMyLoansQuery : IRequest<IReadOnlyList<LoanDetailDto>>;

public sealed class GetMyLoansQueryHandler(
    IApplicationDbContext db,
    ICurrentUserService currentUser,
    IIdentityService identityService,
    IDateTimeProvider clock)
    : IRequestHandler<GetMyLoansQuery, IReadOnlyList<LoanDetailDto>>
{
    public async Task<IReadOnlyList<LoanDetailDto>> Handle(GetMyLoansQuery request, CancellationToken cancellationToken)
    {
        var userId = currentUser.UserId ?? throw new ForbiddenAccessException();
        var reader = await db.Readers.AsNoTracking().FirstOrDefaultAsync(r => r.UserId == userId, cancellationToken)
            ?? throw new NotFoundException("Hồ sơ bạn đọc", userId);

        var query = db.Loans.AsNoTracking().Where(l => l.ReaderId == reader.Id);
        return await LoanProjectionHelper.ProjectLoansAsync(query, identityService, clock.UtcNow, cancellationToken);
    }
}

public sealed record CreateLoanCommand(
    string? QrPayload,
    string? CardNumber,
    IReadOnlyList<string> CopyCodes,
    string? Note) : IRequest<LoanDetailDto>;

public sealed class CreateLoanCommandValidator : AbstractValidator<CreateLoanCommand>
{
    public CreateLoanCommandValidator()
    {
        RuleFor(x => x)
            .Must(x => !string.IsNullOrWhiteSpace(x.QrPayload) || !string.IsNullOrWhiteSpace(x.CardNumber))
            .WithMessage("Vui lòng cung cấp mã QR động hoặc số thẻ thư viện.");
        RuleFor(x => x.CopyCodes).NotEmpty().Must(c => c.Count is >= 1 and <= 5)
            .WithMessage("Mỗi phiếu mượn phải có từ 1 đến 5 mã bản sao.");
        RuleForEach(x => x.CopyCodes).NotEmpty();
        RuleFor(x => x.Note).MaximumLength(500);
    }
}

public sealed class CreateLoanCommandHandler(
    IApplicationDbContext db,
    IUnitOfWork unitOfWork,
    ICurrentUserService currentUser,
    IIdentityService identityService,
    IQrValidationService qrValidationService,
    ISystemSettingsProvider settingsProvider,
    IDateTimeProvider clock)
    : IRequestHandler<CreateLoanCommand, LoanDetailDto>
{
    public async Task<LoanDetailDto> Handle(CreateLoanCommand request, CancellationToken cancellationToken)
    {
        var librarianId = currentUser.UserId ?? throw new ForbiddenAccessException();
        var settings = await settingsProvider.GetSettingsAsync(cancellationToken);
        var now = clock.UtcNow;

        string cardNumber;
        if (!string.IsNullOrWhiteSpace(request.QrPayload))
        {
            // QT09: Kiểm tra chữ ký HMAC, cửa sổ 60s và chống replay Nonce
            cardNumber = qrValidationService.ValidateAndExtractCardNumber(request.QrPayload, settings.QrTtlSeconds);
        }
        else
        {
            cardNumber = request.CardNumber!.Trim();
        }

        var normalizedCodes = request.CopyCodes
            .Select(c => c.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        if (normalizedCodes.Count != request.CopyCodes.Count)
        {
            throw new DomainRuleException(DomainErrorCodes.InvalidOperation, "Danh sách mã bản sao bị trùng lặp.", 400);
        }

        await unitOfWork.BeginTransactionAsync(cancellationToken);
        try
        {
            // Pessimistic Row-level Locking (SELECT ... FOR UPDATE) chống race condition khi 2 quầy mượn cùng 1 cuốn
            var copies = await db.GetBookCopiesForUpdateAsync(normalizedCodes, cancellationToken);
            if (copies.Count != normalizedCodes.Count)
            {
                var foundCodes = copies.Select(c => c.CopyCode).ToHashSet(StringComparer.OrdinalIgnoreCase);
                var missing = normalizedCodes.First(c => !foundCodes.Contains(c));
                throw new NotFoundException("Bản sao sách", missing);
            }

            var reader = await db.Readers
                .Include(r => r.LibraryCard)
                .FirstOrDefaultAsync(r => r.LibraryCard.CardNumber.ToLower() == cardNumber.ToLower(), cancellationToken)
                ?? throw new NotFoundException("Thẻ bạn đọc", cardNumber);

            var activeLoansCount = await db.LoanItems
                .CountAsync(i => i.Loan.ReaderId == reader.Id && (i.Status == LoanItemStatus.Borrowed || i.Status == LoanItemStatus.Overdue), cancellationToken);

            var unpaidFineTotal = await db.Fines
                .Where(f => f.ReaderId == reader.Id && f.Status == FineStatus.Unpaid)
                .SumAsync(f => (decimal?)f.Amount, cancellationToken) ?? 0m;

            var copyIds = copies.Select(c => c.Id).ToList();
            var readyReservations = await db.Reservations
                .Where(r => r.ReaderId == reader.Id && r.Status == ReservationStatus.ReadyForPickup && r.AssignedCopyId != null && copyIds.Contains(r.AssignedCopyId.Value))
                .ToListAsync(cancellationToken);

            var loan = Loan.Create(
                reader,
                librarianId,
                copies,
                activeLoansCount,
                unpaidFineTotal,
                settings.MaxBooksPerReader,
                settings.DefaultLoanDays,
                now,
                request.Note,
                readyReservations);

            db.Loans.Add(loan);
            await db.SaveChangesAsync(cancellationToken);
            await unitOfWork.CommitTransactionAsync(cancellationToken);

            var created = await LoanProjectionHelper.ProjectLoansAsync(
                db.Loans.AsNoTracking().Where(l => l.Id == loan.Id),
                identityService,
                now,
                cancellationToken);

            return created[0];
        }
        catch
        {
            await unitOfWork.RollbackTransactionAsync(cancellationToken);
            throw;
        }
    }
}

public sealed record ReturnBookCopyCommand(string CopyCode, string Condition) : IRequest<ReturnResultDto>;

public sealed class ReturnBookCopyCommandValidator : AbstractValidator<ReturnBookCopyCommand>
{
    public ReturnBookCopyCommandValidator()
    {
        RuleFor(x => x.CopyCode).NotEmpty().MinimumLength(2);
        RuleFor(x => x.Condition).NotEmpty().Must(c => Enum.TryParse<ReturnCondition>(c, true, out _))
            .WithMessage("Tình trạng sách trả phải là Normal, Damaged hoặc Lost.");
    }
}

public sealed class ReturnBookCopyCommandHandler(
    IApplicationDbContext db,
    IUnitOfWork unitOfWork,
    FineCalculator fineCalculator,
    ISystemSettingsProvider settingsProvider,
    IDateTimeProvider clock)
    : IRequestHandler<ReturnBookCopyCommand, ReturnResultDto>
{
    public async Task<ReturnResultDto> Handle(ReturnBookCopyCommand request, CancellationToken cancellationToken)
    {
        var settings = await settingsProvider.GetSettingsAsync(cancellationToken);
        var condition = Enum.Parse<ReturnCondition>(request.Condition, ignoreCase: true);
        var now = clock.UtcNow;

        await unitOfWork.BeginTransactionAsync(cancellationToken);
        try
        {
            var copy = await db.GetBookCopyForUpdateAsync(request.CopyCode.Trim(), cancellationToken)
                ?? throw new NotFoundException("Bản sao sách", request.CopyCode);

            var book = await db.Books.FirstOrDefaultAsync(b => b.Id == copy.BookId, cancellationToken)
                ?? throw new NotFoundException("Đầu sách", copy.BookId);

            // Tìm LoanItem đang mở; nếu tất cả đều Returned -> QT11 (ERR_ALREADY_RETURNED)
            var activeItem = await db.LoanItems
                .Include(i => i.Loan)
                .FirstOrDefaultAsync(i => i.BookCopyId == copy.Id && i.Status != LoanItemStatus.Returned, cancellationToken);

            if (activeItem is null)
            {
                var hasAnyPastLoan = await db.LoanItems.AnyAsync(i => i.BookCopyId == copy.Id, cancellationToken);
                if (hasAnyPastLoan)
                {
                    throw new DomainRuleException(DomainErrorCodes.AlreadyReturned, $"Bản sao '{copy.CopyCode}' đã được ghi nhận trả trước đó.");
                }

                throw new NotFoundException("Phiếu mượn đang mở cho bản sao", copy.CopyCode);
            }

            activeItem.MarkReturned(now);

            Fine? generatedFine = null;

            // QT04 (trễ hạn) + QT07 (hỏng/mất): mỗi Strategy phù hợp sinh một khoản phạt
            var fineContext = new FineCalculationContext(
                book.Price,
                activeItem.DueDate,
                now,
                condition,
                settings.FinePerDay,
                (decimal)settings.DamagedFineFactor,
                (decimal)settings.LostFineFactor);

            foreach (var (reason, amount) in fineCalculator.CalculateAll(fineContext))
            {
                generatedFine = new Fine(activeItem.Loan.ReaderId, activeItem.Id, reason, amount, now);
                db.Fines.Add(generatedFine);
            }

            switch (condition)
            {
                case ReturnCondition.Lost:
                    copy.MarkLost();
                    break;
                case ReturnCondition.Damaged:
                    copy.MarkDamaged();
                    break;
            }

            AssignedReservationSummaryDto? assignedReservationSummary = null;

            // QT08: Nếu sách trả Bình thường -> kiểm tra hàng chờ FIFO
            if (condition == ReturnCondition.Normal)
            {
                var nextReservation = await db.Reservations
                    .Include(r => r.Reader)
                        .ThenInclude(rd => rd.LibraryCard)
                    .Where(r => r.BookId == book.Id && r.Status == ReservationStatus.Pending)
                    .OrderBy(r => r.CreatedAt)
                    .FirstOrDefaultAsync(cancellationToken);

                if (nextReservation is not null)
                {
                    copy.MarkReserved();
                    nextReservation.AssignCopy(copy.Id, now, settings.ReservationHoldHours);

                    var holdUntil = nextReservation.HoldExpiresAt!.Value;
                    assignedReservationSummary = new AssignedReservationSummaryDto(
                        nextReservation.Id.ToString(),
                        nextReservation.Reader.FullName,
                        nextReservation.Reader.LibraryCard.CardNumber,
                        holdUntil);

                    db.Notifications.Add(new Notification(
                        nextReservation.Reader.UserId,
                        "Sách đặt trước đã sẵn sàng",
                        $"Cuốn \"{book.Title}\" ({copy.CopyCode}) đang được giữ cho bạn đến {holdUntil.ToLocalTime():HH:mm dd/MM/yyyy}.",
                        NotificationType.ReservationReady,
                        now));
                }
                else
                {
                    copy.MarkAvailable();
                }
            }

            await db.SaveChangesAsync(cancellationToken);
            await unitOfWork.CommitTransactionAsync(cancellationToken);

            var loanItemDto = new LoanItemDto(
                activeItem.Id.ToString(),
                activeItem.LoanId.ToString(),
                book.Id.ToString(),
                book.Title,
                copy.Id.ToString(),
                copy.CopyCode,
                activeItem.DueDate,
                activeItem.ReturnDate,
                activeItem.RenewalCount,
                activeItem.Status.ToString());

            var fineDto = generatedFine is null
                ? null
                : new GeneratedFineSummaryDto(
                    generatedFine.Id.ToString(),
                    generatedFine.Reason.ToString(),
                    generatedFine.Amount,
                    generatedFine.Status.ToString());

            return new ReturnResultDto(loanItemDto, fineDto, assignedReservationSummary);
        }
        catch
        {
            await unitOfWork.RollbackTransactionAsync(cancellationToken);
            throw;
        }
    }
}

public sealed record RenewLoanItemCommand(Guid LoanItemId) : IRequest<LoanItemDto>;

public sealed class RenewLoanItemCommandHandler(
    IApplicationDbContext db,
    ICurrentUserService currentUser,
    ISystemSettingsProvider settingsProvider,
    IDateTimeProvider clock)
    : IRequestHandler<RenewLoanItemCommand, LoanItemDto>
{
    public async Task<LoanItemDto> Handle(RenewLoanItemCommand request, CancellationToken cancellationToken)
    {
        var userId = currentUser.UserId ?? throw new ForbiddenAccessException();
        var settings = await settingsProvider.GetSettingsAsync(cancellationToken);
        var now = clock.UtcNow;

        var loanItem = await db.LoanItems
            .Include(i => i.Loan)
                .ThenInclude(l => l.Reader)
                    .ThenInclude(r => r.LibraryCard)
            .Include(i => i.BookCopy)
                .ThenInclude(c => c.Book)
            .FirstOrDefaultAsync(i => i.Id == request.LoanItemId, cancellationToken)
            ?? throw new NotFoundException("Chi tiết phiếu mượn", request.LoanItemId);

        // Chống IDOR: Nếu là Reader, chỉ được gia hạn sách của chính mình
        if (string.Equals(currentUser.Role, UserRole.Reader.ToString(), StringComparison.OrdinalIgnoreCase) &&
            loanItem.Loan.Reader.UserId != userId)
        {
            throw new ForbiddenAccessException("Bạn không có quyền gia hạn phiếu mượn của bạn đọc khác.");
        }

        var hasPendingReservations = await db.Reservations
            .AnyAsync(r => r.BookId == loanItem.BookCopy.BookId && r.Status == ReservationStatus.Pending, cancellationToken);

        var unpaidFineTotal = await db.Fines
            .Where(f => f.ReaderId == loanItem.Loan.ReaderId && f.Status == FineStatus.Unpaid)
            .SumAsync(f => (decimal?)f.Amount, cancellationToken) ?? 0m;

        loanItem.Renew(
            now,
            settings.DefaultLoanDays,
            settings.MaxRenewals,
            hasPendingReservations,
            loanItem.Loan.Reader.LibraryCard,
            unpaidFineTotal);

        await db.SaveChangesAsync(cancellationToken);

        return new LoanItemDto(
            loanItem.Id.ToString(),
            loanItem.LoanId.ToString(),
            loanItem.BookCopy.BookId.ToString(),
            loanItem.BookCopy.Book.Title,
            loanItem.BookCopyId.ToString(),
            loanItem.BookCopy.CopyCode,
            loanItem.DueDate,
            loanItem.ReturnDate,
            loanItem.RenewalCount,
            loanItem.Status.ToString());
    }
}
