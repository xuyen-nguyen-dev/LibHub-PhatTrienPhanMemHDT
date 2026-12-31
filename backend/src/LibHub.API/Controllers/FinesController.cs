using LibHub.Application.Features.Fines;
using LibHub.Domain.Common;
using LibHub.Infrastructure.Identity;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace LibHub.API.Controllers;

[ApiController]
[Route("api/v1/fines")]
public sealed class FinesController(ISender sender) : ControllerBase
{
    [HttpGet("me")]
    [HasPermission(Permissions.FinesMe)]
    public async Task<ActionResult<IReadOnlyList<FineDto>>> GetMyFines(CancellationToken cancellationToken) =>
        Ok(await sender.Send(new GetMyFinesQuery(), cancellationToken));

    [HttpGet]
    [HasPermission(Permissions.FinesView)]
    public async Task<ActionResult<IReadOnlyList<FineDto>>> GetFines(
        [FromQuery] string? status,
        [FromQuery] string? search,
        CancellationToken cancellationToken) =>
        Ok(await sender.Send(new GetFinesQuery(status, search), cancellationToken));

    [HttpPost("{fineId:guid}/pay")]
    [HasPermission(Permissions.FinesCollect)]
    public async Task<ActionResult<FineDto>> PayFine(Guid fineId, CancellationToken cancellationToken) =>
        Ok(await sender.Send(new PayFineCommand(fineId), cancellationToken));
}
