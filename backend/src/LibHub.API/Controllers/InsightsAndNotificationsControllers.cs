using LibHub.Application.Common.Interfaces;
using LibHub.Application.Features.Extensions;
using LibHub.Application.Features.Notifications;
using LibHub.Application.Features.Reports;
using LibHub.Domain.Common;
using LibHub.Infrastructure.Identity;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace LibHub.API.Controllers;

[ApiController]
[Route("api/v1/reports")]
public sealed class ReportsController(ISender sender) : ControllerBase
{
    [HttpGet("dashboard")]
    [HasPermission(Permissions.ReportsView)]
    public async Task<ActionResult<DashboardReportDto>> GetDashboard(
        [FromQuery] string? range = "30d",
        CancellationToken cancellationToken = default) =>
        Ok(await sender.Send(new GetDashboardStatsQuery(range), cancellationToken));
}

[ApiController]
[Route("api/v1/advisor")]
public sealed class AdvisorController(ISender sender) : ControllerBase
{
    [HttpPost("recommend")]
    [HasPermission(Permissions.AdvisorUse)]
    public async Task<ActionResult<AdvisorRecommendResponseDto>> Recommend(
        [FromBody] RecommendBooksQuery query,
        CancellationToken cancellationToken) =>
        Ok(await sender.Send(query, cancellationToken));
}

[ApiController]
[Route("api/v1/notifications")]
public sealed class NotificationsController(ISender sender) : ControllerBase
{
    [HttpGet("me")]
    [HasPermission(Permissions.NotificationsMe)]
    public async Task<ActionResult<IReadOnlyList<NotificationDto>>> GetMyNotifications(CancellationToken cancellationToken) =>
        Ok(await sender.Send(new GetMyNotificationsQuery(), cancellationToken));

    [HttpPatch("{id:guid}/read")]
    [HasPermission(Permissions.NotificationsMe)]
    public async Task<IActionResult> MarkRead(Guid id, CancellationToken cancellationToken)
    {
        await sender.Send(new MarkNotificationReadCommand(id), cancellationToken);
        return Ok(new { message = "Đã đánh dấu đã đọc." });
    }

    [HttpPost("me/read-all")]
    [HasPermission(Permissions.NotificationsMe)]
    public async Task<IActionResult> MarkAllRead(CancellationToken cancellationToken)
    {
        await sender.Send(new MarkAllNotificationsReadCommand(), cancellationToken);
        return Ok(new { message = "Đã đánh dấu tất cả thông báo là đã đọc." });
    }
}
