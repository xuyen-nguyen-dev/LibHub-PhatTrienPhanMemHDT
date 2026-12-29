using LibHub.Application.Features.Readers;
using LibHub.Domain.Common;
using LibHub.Infrastructure.Identity;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace LibHub.API.Controllers;

[ApiController]
[Route("api/v1/readers")]
public sealed class ReadersController(ISender sender) : ControllerBase
{
    public sealed record UpdateCardStatusRequest(string Action, int? ExtendMonths);
    public sealed record UpdateReaderRequest(string StudentCode, string FullName, string ClassName, string Email, string Phone);

    [HttpGet("me/qr-code")]
    [HasPermission(Permissions.CardsMe)]
    public async Task<ActionResult<DynamicQrDto>> GetMyQrCode(CancellationToken cancellationToken) =>
        Ok(await sender.Send(new GetMyQrCodeQuery(), cancellationToken));

    [HttpGet]
    [HasPermission(Permissions.ReadersManage)]
    public async Task<ActionResult<IReadOnlyList<ReaderDto>>> GetReaders(
        [FromQuery] string? search,
        [FromQuery] string? status,
        CancellationToken cancellationToken) =>
        Ok(await sender.Send(new GetReadersQuery(search, status), cancellationToken));

    [HttpPost]
    [HasPermission(Permissions.ReadersManage)]
    public async Task<ActionResult<ReaderDto>> CreateReader([FromBody] CreateReaderCommand command, CancellationToken cancellationToken)
    {
        var created = await sender.Send(command, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPut("{id:guid}")]
    [HasPermission(Permissions.ReadersManage)]
    public async Task<ActionResult<ReaderDto>> UpdateReader(Guid id, [FromBody] UpdateReaderRequest req, CancellationToken cancellationToken) =>
        Ok(await sender.Send(new UpdateReaderCommand(id, req.StudentCode, req.FullName, req.ClassName, req.Email, req.Phone), cancellationToken));

    [HttpPatch("{readerId:guid}/card/status")]
    [HasPermission(Permissions.ReadersManage)]
    public async Task<ActionResult<LibraryCardDto>> UpdateCardStatus(
        Guid readerId,
        [FromBody] UpdateCardStatusRequest req,
        CancellationToken cancellationToken) =>
        Ok(await sender.Send(new UpdateCardStatusCommand(readerId, req.Action, req.ExtendMonths), cancellationToken));
}
