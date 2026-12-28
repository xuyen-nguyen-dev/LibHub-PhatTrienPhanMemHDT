using LibHub.Application.Common.Models;
using LibHub.Application.Features.Books;
using LibHub.Domain.Common;
using LibHub.Infrastructure.Identity;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace LibHub.API.Controllers;

[ApiController]
[Route("api/v1")]
public sealed class BooksController(ISender sender) : ControllerBase
{
    public sealed record CreateLookupRequest(string Name, string? Description);

    public sealed record UpsertBookRequest(
        string Isbn,
        string Title,
        Guid AuthorId,
        Guid CategoryId,
        string Publisher,
        int PublishYear,
        decimal Price,
        string? CoverUrl,
        string? Description);

    public sealed record AddBookCopyRequest(string CopyCode, string ShelfLocation);

    public sealed record UpdateBookCopyRequest(string Status, string? ShelfLocation);

    [HttpGet("authors")]
    [HasPermission(Permissions.BooksView)]
    public async Task<ActionResult<IReadOnlyList<AuthorDto>>> GetAuthors(CancellationToken cancellationToken) =>
        Ok(await sender.Send(new GetAuthorsQuery(), cancellationToken));

    [HttpPost("authors")]
    [HasPermission(Permissions.BooksManage)]
    public async Task<ActionResult<AuthorDto>> CreateAuthor([FromBody] CreateLookupRequest req, CancellationToken cancellationToken)
    {
        var created = await sender.Send(new CreateAuthorCommand(req.Name, req.Description), cancellationToken);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpDelete("authors/{id:guid}")]
    [HasPermission(Permissions.BooksManage)]
    public async Task<IActionResult> DeleteAuthor(Guid id, CancellationToken cancellationToken)
    {
        await sender.Send(new DeleteAuthorCommand(id), cancellationToken);
        return NoContent();
    }

    [HttpGet("categories")]
    [HasPermission(Permissions.BooksView)]
    public async Task<ActionResult<IReadOnlyList<CategoryDto>>> GetCategories(CancellationToken cancellationToken) =>
        Ok(await sender.Send(new GetCategoriesQuery(), cancellationToken));

    [HttpPost("categories")]
    [HasPermission(Permissions.BooksManage)]
    public async Task<ActionResult<CategoryDto>> CreateCategory([FromBody] CreateLookupRequest req, CancellationToken cancellationToken)
    {
        var created = await sender.Send(new CreateCategoryCommand(req.Name, req.Description), cancellationToken);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpDelete("categories/{id:guid}")]
    [HasPermission(Permissions.BooksManage)]
    public async Task<IActionResult> DeleteCategory(Guid id, CancellationToken cancellationToken)
    {
        await sender.Send(new DeleteCategoryCommand(id), cancellationToken);
        return NoContent();
    }

    [HttpGet("books")]
    [HasPermission(Permissions.BooksView)]
    public async Task<ActionResult<PaginatedList<BookSummaryDto>>> SearchBooks(
        [FromQuery] string? search,
        [FromQuery] string? categoryId,
        [FromQuery] string? authorId,
        [FromQuery] string? availability,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        [FromQuery] string? sortBy = "title",
        CancellationToken cancellationToken = default) =>
        Ok(await sender.Send(
            new SearchBooksQuery(search, categoryId, authorId, availability, page, pageSize, sortBy),
            cancellationToken));

    [HttpGet("books/{bookId:guid}")]
    [HasPermission(Permissions.BooksView)]
    public async Task<ActionResult<BookSummaryDto>> GetBookById(Guid bookId, CancellationToken cancellationToken) =>
        Ok(await sender.Send(new GetBookByIdQuery(bookId), cancellationToken));

    [HttpPost("books")]
    [HasPermission(Permissions.BooksManage)]
    public async Task<ActionResult<BookSummaryDto>> CreateBook([FromBody] UpsertBookRequest req, CancellationToken cancellationToken)
    {
        var created = await sender.Send(new CreateBookCommand(
            req.Isbn, req.Title, req.AuthorId, req.CategoryId, req.Publisher,
            req.PublishYear, req.Price, req.CoverUrl, req.Description), cancellationToken);
        return CreatedAtAction(nameof(GetBookById), new { bookId = created.Id }, created);
    }

    [HttpPut("books/{bookId:guid}")]
    [HasPermission(Permissions.BooksManage)]
    public async Task<ActionResult<BookSummaryDto>> UpdateBook(Guid bookId, [FromBody] UpsertBookRequest req, CancellationToken cancellationToken) =>
        Ok(await sender.Send(new UpdateBookCommand(
            bookId, req.Isbn, req.Title, req.AuthorId, req.CategoryId, req.Publisher,
            req.PublishYear, req.Price, req.CoverUrl, req.Description), cancellationToken));

    [HttpDelete("books/{bookId:guid}")]
    [HasPermission(Permissions.BooksManage)]
    public async Task<IActionResult> DeleteBook(Guid bookId, CancellationToken cancellationToken)
    {
        await sender.Send(new DeleteBookCommand(bookId), cancellationToken);
        return NoContent();
    }

    [HttpPost("books/{bookId:guid}/copies")]
    [HasPermission(Permissions.BooksManage)]
    public async Task<ActionResult<BookCopyDto>> AddBookCopy(Guid bookId, [FromBody] AddBookCopyRequest req, CancellationToken cancellationToken)
    {
        var created = await sender.Send(new AddBookCopyCommand(bookId, req.CopyCode, req.ShelfLocation), cancellationToken);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPatch("book-copies/{copyId:guid}")]
    [HasPermission(Permissions.BooksManage)]
    public async Task<ActionResult<BookCopyDto>> UpdateBookCopy(Guid copyId, [FromBody] UpdateBookCopyRequest req, CancellationToken cancellationToken) =>
        Ok(await sender.Send(new UpdateBookCopyCommand(copyId, req.Status, req.ShelfLocation), cancellationToken));
}
