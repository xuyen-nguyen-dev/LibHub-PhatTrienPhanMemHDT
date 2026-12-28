using FluentValidation;
using LibHub.Application.Common.Interfaces;
using LibHub.Domain.Common;
using LibHub.Domain.Entities;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace LibHub.Application.Features.Books;

public sealed record AuthorDto(string Id, string Name, string? Description);
public sealed record CategoryDto(string Id, string Name, string? Description);

public static class CatalogCacheKeys
{
    public const string Authors = "catalog:authors";
    public const string Categories = "catalog:categories";
}

public sealed record GetAuthorsQuery : IRequest<IReadOnlyList<AuthorDto>>;

public sealed class GetAuthorsQueryHandler(
    IApplicationDbContext db,
    ICacheService cache)
    : IRequestHandler<GetAuthorsQuery, IReadOnlyList<AuthorDto>>
{
    public async Task<IReadOnlyList<AuthorDto>> Handle(GetAuthorsQuery request, CancellationToken cancellationToken)
    {
        var cached = cache.Get<IReadOnlyList<AuthorDto>>(CatalogCacheKeys.Authors);
        if (cached is not null)
        {
            return cached;
        }

        var items = await db.Authors
            .AsNoTracking()
            .OrderBy(a => a.Name)
            .Select(a => new AuthorDto(a.Id.ToString(), a.Name, a.Description))
            .ToListAsync(cancellationToken);

        cache.Set<IReadOnlyList<AuthorDto>>(CatalogCacheKeys.Authors, items, TimeSpan.FromMinutes(30));
        return items;
    }
}

public sealed record CreateAuthorCommand(string Name, string? Description) : IRequest<AuthorDto>;

public sealed class CreateAuthorCommandValidator : AbstractValidator<CreateAuthorCommand>
{
    public CreateAuthorCommandValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(150);
    }
}

public sealed class CreateAuthorCommandHandler(
    IApplicationDbContext db,
    ICacheService cache)
    : IRequestHandler<CreateAuthorCommand, AuthorDto>
{
    public async Task<AuthorDto> Handle(CreateAuthorCommand request, CancellationToken cancellationToken)
    {
        var trimmed = request.Name.Trim();
        var exists = await db.Authors.AnyAsync(a => a.Name.ToLower() == trimmed.ToLower(), cancellationToken);
        if (exists)
        {
            throw new ConflictException(DomainErrorCodes.DuplicateResource, $"Tác giả '{trimmed}' đã tồn tại.");
        }

        var author = new Author(trimmed, request.Description);
        db.Authors.Add(author);
        await db.SaveChangesAsync(cancellationToken);
        cache.Remove(CatalogCacheKeys.Authors);

        return new AuthorDto(author.Id.ToString(), author.Name, author.Description);
    }
}

public sealed record DeleteAuthorCommand(Guid Id) : IRequest;

public sealed class DeleteAuthorCommandHandler(
    IApplicationDbContext db,
    ICacheService cache)
    : IRequestHandler<DeleteAuthorCommand>
{
    public async Task Handle(DeleteAuthorCommand request, CancellationToken cancellationToken)
    {
        var author = await db.Authors.FirstOrDefaultAsync(a => a.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException("Tác giả", request.Id);

        var hasActiveBooks = await db.Books.AnyAsync(b => b.AuthorId == request.Id && !b.IsDeleted, cancellationToken);
        if (hasActiveBooks)
        {
            throw new DomainRuleException(DomainErrorCodes.AuthorInUse, "Không thể xóa tác giả đang có đầu sách trong thư viện.");
        }

        db.Authors.Remove(author);
        await db.SaveChangesAsync(cancellationToken);
        cache.Remove(CatalogCacheKeys.Authors);
    }
}

public sealed record GetCategoriesQuery : IRequest<IReadOnlyList<CategoryDto>>;

public sealed class GetCategoriesQueryHandler(
    IApplicationDbContext db,
    ICacheService cache)
    : IRequestHandler<GetCategoriesQuery, IReadOnlyList<CategoryDto>>
{
    public async Task<IReadOnlyList<CategoryDto>> Handle(GetCategoriesQuery request, CancellationToken cancellationToken)
    {
        var cached = cache.Get<IReadOnlyList<CategoryDto>>(CatalogCacheKeys.Categories);
        if (cached is not null)
        {
            return cached;
        }

        var items = await db.Categories
            .AsNoTracking()
            .OrderBy(c => c.Name)
            .Select(c => new CategoryDto(c.Id.ToString(), c.Name, c.Description))
            .ToListAsync(cancellationToken);

        cache.Set<IReadOnlyList<CategoryDto>>(CatalogCacheKeys.Categories, items, TimeSpan.FromMinutes(30));
        return items;
    }
}

public sealed record CreateCategoryCommand(string Name, string? Description) : IRequest<CategoryDto>;

public sealed class CreateCategoryCommandValidator : AbstractValidator<CreateCategoryCommand>
{
    public CreateCategoryCommandValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(150);
    }
}

public sealed class CreateCategoryCommandHandler(
    IApplicationDbContext db,
    ICacheService cache)
    : IRequestHandler<CreateCategoryCommand, CategoryDto>
{
    public async Task<CategoryDto> Handle(CreateCategoryCommand request, CancellationToken cancellationToken)
    {
        var trimmed = request.Name.Trim();
        var exists = await db.Categories.AnyAsync(c => c.Name.ToLower() == trimmed.ToLower(), cancellationToken);
        if (exists)
        {
            throw new ConflictException(DomainErrorCodes.DuplicateResource, $"Thể loại '{trimmed}' đã tồn tại.");
        }

        var category = new Category(trimmed, request.Description);
        db.Categories.Add(category);
        await db.SaveChangesAsync(cancellationToken);
        cache.Remove(CatalogCacheKeys.Categories);

        return new CategoryDto(category.Id.ToString(), category.Name, category.Description);
    }
}

public sealed record DeleteCategoryCommand(Guid Id) : IRequest;

public sealed class DeleteCategoryCommandHandler(
    IApplicationDbContext db,
    ICacheService cache)
    : IRequestHandler<DeleteCategoryCommand>
{
    public async Task Handle(DeleteCategoryCommand request, CancellationToken cancellationToken)
    {
        var category = await db.Categories.FirstOrDefaultAsync(c => c.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException("Thể loại", request.Id);

        var hasActiveBooks = await db.Books.AnyAsync(b => b.CategoryId == request.Id && !b.IsDeleted, cancellationToken);
        if (hasActiveBooks)
        {
            throw new DomainRuleException(DomainErrorCodes.CategoryInUse, "Không thể xóa thể loại đang có đầu sách trong thư viện.");
        }

        db.Categories.Remove(category);
        await db.SaveChangesAsync(cancellationToken);
        cache.Remove(CatalogCacheKeys.Categories);
    }
}
