using LibHub.Application.Common.Interfaces;
using LibHub.Application.Features.Reservations;
using LibHub.Domain.Common;
using LibHub.Infrastructure.Identity;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LibHub.API.Controllers;

[ApiController]
[Route("api/v1/reservations")]
public sealed class ReservationsController(ISender sender, ICurrentUserService currentUser) : ControllerBase
{
    [HttpGet("me")]
    [HasPermission(Permissions.ReservationsMe)]
    public async Task<ActionResult<IReadOnlyList<ReservationDto>>> GetMyReservations(CancellationToken cancellationToken) =>
        Ok(await sender.Send(new GetMyReservationsQuery(), cancellationToken));

    [HttpGet]
    [HasPermission(Permissions.ReservationsManage)]
    public async Task<ActionResult<IReadOnlyList<ReservationDto>>> GetReservations(
        [FromQuery] string? status,
        [FromQuery] string? search,
        CancellationToken cancellationToken) =>
        Ok(await sender.Send(new GetReservationsQuery(status, search), cancellationToken));

    [HttpPost]
    [HasPermission(Permissions.ReservationsCreate)]
    public async Task<ActionResult<ReservationDto>> CreateReservation([FromBody] CreateReservationCommand command, CancellationToken cancellationToken)
    {
        var created = await sender.Send(command, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPost("{reservationId:guid}/cancel")]
    [Authorize]
    public async Task<IActionResult> CancelReservation(Guid reservationId, CancellationToken cancellationToken)
    {
        if (!currentUser.HasPermission(Permissions.ReservationsMe) &&
            !currentUser.HasPermission(Permissions.ReservationsManage))
        {
            return Forbid();
        }

        await sender.Send(new CancelReservationCommand(reservationId), cancellationToken);
        return Ok(new { message = "Đã hủy yêu cầu đặt trước." });
    }
}
