using FluentValidation;
using LibHub.Application.Common.Interfaces;
using LibHub.Application.Common.Models;
using LibHub.Domain.Common;
using LibHub.Domain.Entities;
using LibHub.Domain.Enums;
using LibHub.Domain.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace LibHub.Application.Features.Books;

public sealed record BookCopyDto(
    string Id,
    string BookId,
    string CopyCode,
    string ShelfLocation,
    string Status);

public sealed record BookSummaryDto(
    string Id,
    string Isbn,
    string Title,
    string AuthorId,
    string AuthorName,
    string CategoryId,
    string CategoryName,
    string Publisher,
    int PublishYear,
    decimal Price,
    string? CoverUrl,
    string? Description,
    int TotalCopies,
    int AvailableCopies,
    IReadOnlyList<BookCopyDto> Copies);

public sealed record SearchBooksQuery(
    string? Search,
    string? CategoryId,
    string? AuthorId,
    string? Availability,
    int Page = 1,
    int PageSize = 10,
    string? SortBy = "title") : IRequest<PaginatedList<BookSummaryDto>>;

public sealed class SearchBooksQueryHandler(IApplicationDbContext db)
    : IRequestHandler<SearchBooksQuery, PaginatedList<BookSummaryDto>>
{
    public async Task<PaginatedList<BookSummaryDto>> Handle(SearchBooksQuery request, CancellationToken cancellationToken)
    {
        var page = request.Page < 1 ? 1 : request.Page;
        var pageSize = request.PageSize is < 1 or > 100 ? 10 : request.PageSize;

        var query = db.Books
            .AsNoTracking()
            .Where(b => !b.IsDeleted);

        if (!string.IsNullOrWhiteSpace(request.Search))
        {
            var term = request.Search.Trim().ToLower();
            query = query.Where(b =>
                b.Title.ToLower().Contains(term) ||
                b.Isbn.ToLower().Contains(term) ||
                b.Author.Name.ToLower().Contains(term));
        }

        if (Guid.TryParse(request.CategoryId, out var catId))
        {
            query = query.Where(b => b.CategoryId == catId);
        }

        if (Guid.TryParse(request.AuthorId, out var authId))
        {
            query = query.Where(b => b.AuthorId == authId);
        }

        if (string.Equals(request.Availability, "available", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(b => b.Copies.Any(c => c.Status == BookCopyStatus.Available));
        }
        else if (string.Equals(request.Availability, "unavailable", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(b => !b.Copies.Any(c => c.Status == BookCopyStatus.Available));
        }

        query = request.SortBy switch
        {
            "publishYear" => query.OrderByDescending(b => b.PublishYear).ThenBy(b => b.Title),
            "availableCopies" => query.OrderByDescending(b => b.Copies.Count(c => c.Status == BookCopyStatus.Available)).ThenBy(b => b.Title),
            _ => query.OrderBy(b => b.Title)
        };

        var totalCount = await query.CountAsync(cancellationToken);

        var books = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(b => new BookSummaryDto(
                b.Id.ToString(),
                b.Isbn,
                b.Title,
                b.AuthorId.ToString(),
                b.Author.Name,
                b.CategoryId.ToString(),
                b.Category.Name,
                b.Publisher,
                b.PublishYear,
                b.Price,
                b.CoverUrl,
                b.Description,
                b.Copies.Count,
                b.Copies.Count(c => c.Status == BookCopyStatus.Available),
                b.Copies.OrderBy(c => c.CopyCode)
                    .Select(c => new BookCopyDto(
                        c.Id.ToString(),
                        c.BookId.ToString(),
                        c.CopyCode,
                        c.ShelfLocation,
                        c.Status.ToString()))
                    .ToList()))
            .ToListAsync(cancellationToken);

        return new PaginatedList<BookSummaryDto>(books, page, pageSize, totalCount);
    }
}

public sealed record GetBookByIdQuery(Guid BookId) : IRequest<BookSummaryDto>;

public sealed class GetBookByIdQueryHandler(IApplicationDbContext db)
    : IRequestHandler<GetBookByIdQuery, BookSummaryDto>
{
    public async Task<BookSummaryDto> Handle(GetBookByIdQuery request, CancellationToken cancellationToken)
    {
        var book = await db.Books
            .AsNoTracking()
            .Where(b => b.Id == request.BookId && !b.IsDeleted)
            .Select(b => new BookSummaryDto(
                b.Id.ToString(),
                b.Isbn,
                b.Title,
                b.AuthorId.ToString(),
                b.Author.Name,
                b.CategoryId.ToString(),
                b.Category.Name,
                b.Publisher,
                b.PublishYear,
                b.Price,
                b.CoverUrl,
                b.Description,
                b.Copies.Count,
                b.Copies.Count(c => c.Status == BookCopyStatus.Available),
                b.Copies.OrderBy(c => c.CopyCode)
                    .Select(c => new BookCopyDto(
                        c.Id.ToString(),
                        c.BookId.ToString(),
                        c.CopyCode,
                        c.ShelfLocation,
                        c.Status.ToString()))
                    .ToList()))
            .FirstOrDefaultAsync(cancellationToken);

        return book ?? throw new NotFoundException("Đầu sách", request.BookId);
    }
}

public sealed record CreateBookCommand(
    string Isbn,
    string Title,
    Guid AuthorId,
    Guid CategoryId,
    string Publisher,
    int PublishYear,
    decimal Price,
    string? CoverUrl,
    string? Description) : IRequest<BookSummaryDto>;

public sealed class CreateBookCommandValidator : AbstractValidator<CreateBookCommand>
{
    public CreateBookCommandValidator()
    {
        RuleFor(x => x.Isbn).NotEmpty().Length(6, 20);
        RuleFor(x => x.Title).NotEmpty().Length(2, 255);
        RuleFor(x => x.AuthorId).NotEmpty();
        RuleFor(x => x.CategoryId).NotEmpty();
        RuleFor(x => x.Publisher).NotEmpty().MinimumLength(2).MaximumLength(150);
        RuleFor(x => x.PublishYear).InclusiveBetween(1400, 2100);
        RuleFor(x => x.Price).GreaterThanOrEqualTo(0);
    }
}

public sealed class CreateBookCommandHandler(IApplicationDbContext db, ISender sender)
    : IRequestHandler<CreateBookCommand, BookSummaryDto>
{
    public async Task<BookSummaryDto> Handle(CreateBookCommand request, CancellationToken cancellationToken)
    {
        var isbn = request.Isbn.Trim();
        var isbnExists = await db.Books.AnyAsync(b => b.Isbn.ToLower() == isbn.ToLower(), cancellationToken);
        if (isbnExists)
        {
            throw new ConflictException(DomainErrorCodes.IsbnExists, $"Mã ISBN '{isbn}' đã tồn tại trong hệ thống.");
        }

        if (!await db.Authors.AnyAsync(a => a.Id == request.AuthorId, cancellationToken))
        {
            throw new NotFoundException("Tác giả", request.AuthorId);
        }

        if (!await db.Categories.AnyAsync(c => c.Id == request.CategoryId, cancellationToken))
        {
            throw new NotFoundException("Thể loại", request.CategoryId);
        }

        var book = new Book(
            isbn,
            request.Title,
            request.AuthorId,
            request.CategoryId,
            request.Publisher,
            request.PublishYear,
            request.Price,
            request.CoverUrl,
            request.Description);

        db.Books.Add(book);
        await db.SaveChangesAsync(cancellationToken);

        return await sender.Send(new GetBookByIdQuery(book.Id), cancellationToken);
    }
}

public sealed record UpdateBookCommand(
    Guid BookId,
    string Isbn,
    string Title,
    Guid AuthorId,
    Guid CategoryId,
    string Publisher,
    int PublishYear,
    decimal Price,
    string? CoverUrl,
    string? Description) : IRequest<BookSummaryDto>;

public sealed class UpdateBookCommandValidator : AbstractValidator<UpdateBookCommand>
{
    public UpdateBookCommandValidator()
    {
        RuleFor(x => x.Isbn).NotEmpty().Length(6, 20);
        RuleFor(x => x.Title).NotEmpty().Length(2, 255);
        RuleFor(x => x.AuthorId).NotEmpty();
        RuleFor(x => x.CategoryId).NotEmpty();
        RuleFor(x => x.Publisher).NotEmpty().MinimumLength(2).MaximumLength(150);
        RuleFor(x => x.PublishYear).InclusiveBetween(1400, 2100);
        RuleFor(x => x.Price).GreaterThanOrEqualTo(0);
    }
}

public sealed class UpdateBookCommandHandler(IApplicationDbContext db, ISender sender, IDateTimeProvider clock)
    : IRequestHandler<UpdateBookCommand, BookSummaryDto>
{
    public async Task<BookSummaryDto> Handle(UpdateBookCommand request, CancellationToken cancellationToken)
    {
        var book = await db.Books.FirstOrDefaultAsync(b => b.Id == request.BookId && !b.IsDeleted, cancellationToken)
            ?? throw new NotFoundException("Đầu sách", request.BookId);

        var isbn = request.Isbn.Trim();
        var isbnExists = await db.Books.AnyAsync(b => b.Id != request.BookId && b.Isbn.ToLower() == isbn.ToLower(), cancellationToken);
        if (isbnExists)
        {
            throw new ConflictException(DomainErrorCodes.IsbnExists, $"Mã ISBN '{isbn}' đã thuộc về một đầu sách khác.");
        }

        book.Update(
            isbn,
            request.Title,
            request.AuthorId,
            request.CategoryId,
            request.Publisher,
            request.PublishYear,
            request.Price,
            request.CoverUrl,
            request.Description,
            clock.UtcNow);

        await db.SaveChangesAsync(cancellationToken);
        return await sender.Send(new GetBookByIdQuery(book.Id), cancellationToken);
    }
}

public sealed record DeleteBookCommand(Guid BookId) : IRequest;

public sealed class DeleteBookCommandHandler(IApplicationDbContext db, IDateTimeProvider clock)
    : IRequestHandler<DeleteBookCommand>
{
    public async Task Handle(DeleteBookCommand request, CancellationToken cancellationToken)
    {
        var book = await db.Books
            .Include(b => b.Copies)
            .FirstOrDefaultAsync(b => b.Id == request.BookId && !b.IsDeleted, cancellationToken)
            ?? throw new NotFoundException("Đầu sách", request.BookId);

        // QT10
        book.SoftDelete(clock.UtcNow);
        await db.SaveChangesAsync(cancellationToken);
    }
}

public sealed record AddBookCopyCommand(Guid BookId, string CopyCode, string ShelfLocation) : IRequest<BookCopyDto>;

public sealed class AddBookCopyCommandValidator : AbstractValidator<AddBookCopyCommand>
{
    public AddBookCopyCommandValidator()
    {
        RuleFor(x => x.BookId).NotEmpty();
        RuleFor(x => x.CopyCode).NotEmpty().Length(3, 30);
        RuleFor(x => x.ShelfLocation).NotEmpty().Length(2, 50);
    }
}

public sealed class AddBookCopyCommandHandler(IApplicationDbContext db)
    : IRequestHandler<AddBookCopyCommand, BookCopyDto>
{
    public async Task<BookCopyDto> Handle(AddBookCopyCommand request, CancellationToken cancellationToken)
    {
        var bookExists = await db.Books.AnyAsync(b => b.Id == request.BookId && !b.IsDeleted, cancellationToken);
        if (!bookExists)
        {
            throw new NotFoundException("Đầu sách", request.BookId);
        }

        var code = request.CopyCode.Trim();
        var duplicateCode = await db.BookCopies.AnyAsync(c => c.CopyCode.ToLower() == code.ToLower(), cancellationToken);
        if (duplicateCode)
        {
            throw new ConflictException(DomainErrorCodes.CopyCodeExists, $"Mã bản sao '{code}' đã tồn tại.");
        }

        var copy = new BookCopy(request.BookId, code, request.ShelfLocation);
        db.BookCopies.Add(copy);
        await db.SaveChangesAsync(cancellationToken);

        return new BookCopyDto(
            copy.Id.ToString(),
            copy.BookId.ToString(),
            copy.CopyCode,
            copy.ShelfLocation,
            copy.Status.ToString());
    }
}

public sealed record UpdateBookCopyCommand(Guid CopyId, string Status, string? ShelfLocation) : IRequest<BookCopyDto>;

public sealed class UpdateBookCopyCommandValidator : AbstractValidator<UpdateBookCopyCommand>
{
    public UpdateBookCopyCommandValidator()
    {
        RuleFor(x => x.CopyId).NotEmpty();
        RuleFor(x => x.Status).NotEmpty().Must(s => Enum.TryParse<BookCopyStatus>(s, true, out _))
            .WithMessage("Trạng thái bản sao không hợp lệ.");
    }
}

public sealed class UpdateBookCopyCommandHandler(IApplicationDbContext db)
    : IRequestHandler<UpdateBookCopyCommand, BookCopyDto>
{
    public async Task<BookCopyDto> Handle(UpdateBookCopyCommand request, CancellationToken cancellationToken)
    {
        var copy = await db.BookCopies.FirstOrDefaultAsync(c => c.Id == request.CopyId, cancellationToken)
            ?? throw new NotFoundException("Bản sao sách", request.CopyId);

        var status = Enum.Parse<BookCopyStatus>(request.Status, ignoreCase: true);
        copy.Update(status, request.ShelfLocation);
        await db.SaveChangesAsync(cancellationToken);

        return new BookCopyDto(
            copy.Id.ToString(),
            copy.BookId.ToString(),
            copy.CopyCode,
            copy.ShelfLocation,
            copy.Status.ToString());
    }
}
