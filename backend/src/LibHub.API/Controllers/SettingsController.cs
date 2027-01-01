using LibHub.Application.Common.Interfaces;
using LibHub.Application.Features.Settings;
using LibHub.Domain.Common;
using LibHub.Infrastructure.Identity;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace LibHub.API.Controllers;

[ApiController]
[Route("api/v1")]
public sealed class SettingsController(ISender sender) : ControllerBase
{
    [HttpGet("settings")]
    [HasPermission(Permissions.SettingsView)]
    public async Task<ActionResult<SystemSettingsDto>> GetSettings(CancellationToken cancellationToken) =>
        Ok(await sender.Send(new GetSettingsQuery(), cancellationToken));

    [HttpPut("settings")]
    [HasPermission(Permissions.SettingsManage)]
    public async Task<ActionResult<SystemSettingsDto>> UpdateSettings(
        [FromBody] UpdateSettingsCommand command,
        CancellationToken cancellationToken) =>
        Ok(await sender.Send(command, cancellationToken));

    [HttpGet("users/staff")]
    [HasPermission(Permissions.UsersManage)]
    public async Task<ActionResult<IReadOnlyList<StaffUserDto>>> GetStaffUsers(CancellationToken cancellationToken) =>
        Ok(await sender.Send(new GetStaffUsersQuery(), cancellationToken));

    [HttpPost("users/staff")]
    [HasPermission(Permissions.UsersManage)]
    public async Task<ActionResult<StaffUserDto>> CreateStaffUser(
        [FromBody] CreateStaffUserCommand command,
        CancellationToken cancellationToken)
    {
        var created = await sender.Send(command, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPatch("users/staff/{id:guid}/toggle-active")]
    [HasPermission(Permissions.UsersManage)]
    public async Task<ActionResult<StaffUserDto>> ToggleStaffActive(Guid id, CancellationToken cancellationToken) =>
        Ok(await sender.Send(new ToggleStaffActiveCommand(id), cancellationToken));
}
