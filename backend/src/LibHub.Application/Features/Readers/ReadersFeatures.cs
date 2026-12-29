using FluentValidation;
using LibHub.Application.Common.Interfaces;
using LibHub.Domain.Common;
using LibHub.Domain.Entities;
using LibHub.Domain.Enums;
using LibHub.Domain.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace LibHub.Application.Features.Readers;

public sealed record LibraryCardDto(
    string Id,
    string CardNumber,
    DateTime IssuedDate,
    DateTime ExpiryDate,
    string Status);

public sealed record ReaderDto(
    string Id,
    string UserId,
    string StudentCode,
    string FullName,
    string ClassName,
    string Email,
    string Phone,
    int ActiveLoansCount,
    decimal UnpaidFineAmount,
    double OverdueRate,
    LibraryCardDto Card);

public sealed record DynamicQrDto(
    string QrPayload,
    string CardNumber,
    string StudentName,
    string StudentCode,
    string CardStatus,
    DateTime ExpiryDate,
    DateTime ExpiresAt,
    int TtlSeconds);

public sealed record GetMyQrCodeQuery : IRequest<DynamicQrDto>;

public sealed class GetMyQrCodeQueryHandler(
    IApplicationDbContext db,
    ICurrentUserService currentUser,
    IQrTokenSigner qrSigner,
    ISystemSettingsProvider settingsProvider,
    IDateTimeProvider clock)
    : IRequestHandler<GetMyQrCodeQuery, DynamicQrDto>
{
    public async Task<DynamicQrDto> Handle(GetMyQrCodeQuery request, CancellationToken cancellationToken)
    {
        var userId = currentUser.UserId ?? throw new ForbiddenAccessException();

        var reader = await db.Readers
            .AsNoTracking()
            .Include(r => r.LibraryCard)
            .FirstOrDefaultAsync(r => r.UserId == userId, cancellationToken)
            ?? throw new NotFoundException("Hồ sơ bạn đọc", userId);

        if (reader.LibraryCard is null)
        {
            throw new NotFoundException("Thẻ thư viện", reader.Id);
        }

        var settings = await settingsProvider.GetSettingsAsync(cancellationToken);
        var now = clock.UtcNow;
        var effectiveStatus = reader.LibraryCard.Status == CardStatus.Active && reader.LibraryCard.ExpiryDate < now
            ? CardStatus.Expired
            : reader.LibraryCard.Status;

        var (payload, expiresAt) = qrSigner.GenerateToken(reader.LibraryCard.CardNumber, now, settings.QrTtlSeconds);

        return new DynamicQrDto(
            payload,
            reader.LibraryCard.CardNumber,
            reader.FullName,
            reader.StudentCode,
            effectiveStatus.ToString(),
            reader.LibraryCard.ExpiryDate,
            expiresAt,
            settings.QrTtlSeconds);
    }
}

public sealed record GetReadersQuery(string? Search, string? Status) : IRequest<IReadOnlyList<ReaderDto>>;

public sealed class GetReadersQueryHandler(
    IApplicationDbContext db,
    IDateTimeProvider clock)
    : IRequestHandler<GetReadersQuery, IReadOnlyList<ReaderDto>>
{
    public async Task<IReadOnlyList<ReaderDto>> Handle(GetReadersQuery request, CancellationToken cancellationToken)
    {
        var query = db.Readers
            .AsNoTracking()
            .Include(r => r.LibraryCard)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(request.Search))
        {
            var term = request.Search.Trim().ToLower();
            query = query.Where(r =>
                r.FullName.ToLower().Contains(term) ||
                r.StudentCode.ToLower().Contains(term) ||
                r.LibraryCard.CardNumber.ToLower().Contains(term));
        }

        if (!string.IsNullOrWhiteSpace(request.Status) &&
            Enum.TryParse<CardStatus>(request.Status, true, out var statusFilter))
        {
            query = query.Where(r => r.LibraryCard.Status == statusFilter);
        }

        var now = clock.UtcNow;
        var readers = await query
            .OrderBy(r => r.FullName)
            .Select(r => new
            {
                Reader = r,
                Card = r.LibraryCard,
                ActiveLoansCount = r.Loans.SelectMany(l => l.Items)
                    .Count(i => i.Status == LoanItemStatus.Borrowed || i.Status == LoanItemStatus.Overdue),
                UnpaidFineAmount = r.Fines
                    .Where(f => f.Status == FineStatus.Unpaid)
                    .Sum(f => (decimal?)f.Amount) ?? 0m
            })
            .ToListAsync(cancellationToken);

        return readers.Select(x =>
        {
            var effectiveStatus = x.Card.Status == CardStatus.Active && x.Card.ExpiryDate < now
                ? CardStatus.Expired
                : x.Card.Status;

            return new ReaderDto(
                x.Reader.Id.ToString(),
                x.Reader.UserId.ToString(),
                x.Reader.StudentCode,
                x.Reader.FullName,
                x.Reader.ClassName,
                x.Reader.Email,
                x.Reader.Phone,
                x.ActiveLoansCount,
                x.UnpaidFineAmount,
                x.Reader.OverdueRate,
                new LibraryCardDto(
                    x.Card.Id.ToString(),
                    x.Card.CardNumber,
                    x.Card.IssuedDate,
                    x.Card.ExpiryDate,
                    effectiveStatus.ToString()));
        }).ToList();
    }
}

public sealed record CreateReaderCommand(
    string? Username,
    string StudentCode,
    string FullName,
    string ClassName,
    string Email,
    string Phone) : IRequest<ReaderDto>;

public sealed class CreateReaderCommandValidator : AbstractValidator<CreateReaderCommand>
{
    public CreateReaderCommandValidator()
    {
        RuleFor(x => x.StudentCode).NotEmpty().Length(3, 20);
        RuleFor(x => x.FullName).NotEmpty().Length(2, 120);
        RuleFor(x => x.ClassName).NotEmpty().Length(2, 50);
        RuleFor(x => x.Email).NotEmpty().EmailAddress();
        RuleFor(x => x.Phone).NotEmpty().Length(9, 15);
    }
}

public sealed class CreateReaderCommandHandler(
    IApplicationDbContext db,
    IIdentityService identityService,
    IDateTimeProvider clock)
    : IRequestHandler<CreateReaderCommand, ReaderDto>
{
    public async Task<ReaderDto> Handle(CreateReaderCommand request, CancellationToken cancellationToken)
    {
        var studentCode = request.StudentCode.Trim();
        var exists = await db.Readers.AnyAsync(r => r.StudentCode.ToLower() == studentCode.ToLower(), cancellationToken);
        if (exists)
        {
            throw new ConflictException(DomainErrorCodes.DuplicateResource, $"Mã sinh viên '{studentCode}' đã tồn tại.");
        }

        var username = string.IsNullOrWhiteSpace(request.Username)
            ? $"sv{studentCode}"
            : request.Username.Trim();

        var account = await identityService.CreateReaderAccountAsync(
            username,
            request.FullName,
            request.Email,
            cancellationToken: cancellationToken);

        var now = clock.UtcNow;
        var reader = new Reader(account.UserId, studentCode, request.FullName, request.ClassName, request.Email, request.Phone);
        var cardNumber = $"LIB{now:yyyy}{Random.Shared.Next(1000, 9999)}";
        while (await db.LibraryCards.AnyAsync(c => c.CardNumber == cardNumber, cancellationToken))
        {
            cardNumber = $"LIB{now:yyyy}{Random.Shared.Next(1000, 9999)}";
        }

        var card = new LibraryCard(reader.Id, cardNumber, now, now.AddYears(1), CardStatus.Active);
        reader.AssignCard(card);

        db.Readers.Add(reader);
        db.LibraryCards.Add(card);
        await db.SaveChangesAsync(cancellationToken);

        return new ReaderDto(
            reader.Id.ToString(),
            reader.UserId.ToString(),
            reader.StudentCode,
            reader.FullName,
            reader.ClassName,
            reader.Email,
            reader.Phone,
            0,
            0m,
            0d,
            new LibraryCardDto(card.Id.ToString(), card.CardNumber, card.IssuedDate, card.ExpiryDate, card.Status.ToString()));
    }
}

public sealed record UpdateReaderCommand(
    Guid Id,
    string StudentCode,
    string FullName,
    string ClassName,
    string Email,
    string Phone) : IRequest<ReaderDto>;

public sealed class UpdateReaderCommandValidator : AbstractValidator<UpdateReaderCommand>
{
    public UpdateReaderCommandValidator()
    {
        RuleFor(x => x.StudentCode).NotEmpty().Length(3, 20);
        RuleFor(x => x.FullName).NotEmpty().Length(2, 120);
        RuleFor(x => x.ClassName).NotEmpty().Length(2, 50);
        RuleFor(x => x.Email).NotEmpty().EmailAddress();
        RuleFor(x => x.Phone).NotEmpty().Length(9, 15);
    }
}

public sealed class UpdateReaderCommandHandler(
    IApplicationDbContext db,
    IIdentityService identityService,
    IDateTimeProvider clock)
    : IRequestHandler<UpdateReaderCommand, ReaderDto>
{
    public async Task<ReaderDto> Handle(UpdateReaderCommand request, CancellationToken cancellationToken)
    {
        var reader = await db.Readers
            .Include(r => r.LibraryCard)
            .FirstOrDefaultAsync(r => r.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException("Bạn đọc", request.Id);

        var studentCode = request.StudentCode.Trim();
        var duplicateCode = await db.Readers.AnyAsync(
            r => r.Id != request.Id && r.StudentCode.ToLower() == studentCode.ToLower(),
            cancellationToken);
        if (duplicateCode)
        {
            throw new ConflictException(DomainErrorCodes.DuplicateResource, $"Mã sinh viên '{studentCode}' đã tồn tại.");
        }

        reader.UpdateProfile(studentCode, request.FullName, request.ClassName, request.Email, request.Phone, clock.UtcNow);
        await identityService.UpdateUserBasicInfoAsync(reader.UserId, reader.FullName, reader.Email, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);

        var activeLoansCount = await db.LoanItems
            .CountAsync(i => i.Loan.ReaderId == reader.Id && (i.Status == LoanItemStatus.Borrowed || i.Status == LoanItemStatus.Overdue), cancellationToken);
        var unpaidFineAmount = await db.Fines
            .Where(f => f.ReaderId == reader.Id && f.Status == FineStatus.Unpaid)
            .SumAsync(f => (decimal?)f.Amount, cancellationToken) ?? 0m;

        var effectiveStatus = reader.LibraryCard.Status == CardStatus.Active && reader.LibraryCard.ExpiryDate < clock.UtcNow
            ? CardStatus.Expired
            : reader.LibraryCard.Status;

        return new ReaderDto(
            reader.Id.ToString(),
            reader.UserId.ToString(),
            reader.StudentCode,
            reader.FullName,
            reader.ClassName,
            reader.Email,
            reader.Phone,
            activeLoansCount,
            unpaidFineAmount,
            reader.OverdueRate,
            new LibraryCardDto(
                reader.LibraryCard.Id.ToString(),
                reader.LibraryCard.CardNumber,
                reader.LibraryCard.IssuedDate,
                reader.LibraryCard.ExpiryDate,
                effectiveStatus.ToString()));
    }
}

public sealed record UpdateCardStatusCommand(Guid ReaderId, string Action, int? ExtendMonths) : IRequest<LibraryCardDto>;

public sealed class UpdateCardStatusCommandValidator : AbstractValidator<UpdateCardStatusCommand>
{
    public UpdateCardStatusCommandValidator()
    {
        RuleFor(x => x.Action).NotEmpty().Must(a => a is "Lock" or "Unlock" or "Renew")
            .WithMessage("Hành động thẻ phải là Lock, Unlock hoặc Renew.");
    }
}

public sealed class UpdateCardStatusCommandHandler(
    IApplicationDbContext db,
    IDateTimeProvider clock)
    : IRequestHandler<UpdateCardStatusCommand, LibraryCardDto>
{
    public async Task<LibraryCardDto> Handle(UpdateCardStatusCommand request, CancellationToken cancellationToken)
    {
        var card = await db.LibraryCards
            .FirstOrDefaultAsync(c => c.ReaderId == request.ReaderId, cancellationToken)
            ?? throw new NotFoundException("Thẻ thư viện của bạn đọc", request.ReaderId);

        var now = clock.UtcNow;
        switch (request.Action)
        {
            case "Lock":
                card.Lock();
                break;
            case "Unlock":
                card.Unlock(now);
                break;
            case "Renew":
                card.Renew(request.ExtendMonths ?? 12, now);
                break;
        }

        await db.SaveChangesAsync(cancellationToken);

        return new LibraryCardDto(
            card.Id.ToString(),
            card.CardNumber,
            card.IssuedDate,
            card.ExpiryDate,
            card.Status.ToString());
    }
}
