using LibHub.Application.Common.Interfaces;
using LibHub.Domain.Common;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace LibHub.Application.Features.Notifications;

public sealed record NotificationDto(
    string Id,
    string Title,
    string Message,
    string Type,
    bool IsRead,
    DateTime CreatedAt);

public sealed record GetMyNotificationsQuery : IRequest<IReadOnlyList<NotificationDto>>;

public sealed class GetMyNotificationsQueryHandler(
    IApplicationDbContext db,
    ICurrentUserService currentUser)
    : IRequestHandler<GetMyNotificationsQuery, IReadOnlyList<NotificationDto>>
{
    public async Task<IReadOnlyList<NotificationDto>> Handle(GetMyNotificationsQuery request, CancellationToken cancellationToken)
    {
        var userId = currentUser.UserId ?? throw new ForbiddenAccessException();

        return await db.Notifications
            .AsNoTracking()
            .Where(n => n.UserId == userId)
            .OrderByDescending(n => n.CreatedAt)
            .Select(n => new NotificationDto(
                n.Id.ToString(),
                n.Title,
                n.Message,
                n.Type.ToString(),
                n.IsRead,
                n.CreatedAt))
            .ToListAsync(cancellationToken);
    }
}

public sealed record MarkNotificationReadCommand(Guid Id) : IRequest;

public sealed class MarkNotificationReadCommandHandler(
    IApplicationDbContext db,
    ICurrentUserService currentUser)
    : IRequestHandler<MarkNotificationReadCommand>
{
    public async Task Handle(MarkNotificationReadCommand request, CancellationToken cancellationToken)
    {
        var userId = currentUser.UserId ?? throw new ForbiddenAccessException();
        var notification = await db.Notifications.FirstOrDefaultAsync(n => n.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException("Thông báo", request.Id);

        if (notification.UserId != userId)
        {
            throw new ForbiddenAccessException();
        }

        notification.MarkRead();
        await db.SaveChangesAsync(cancellationToken);
    }
}

public sealed record MarkAllNotificationsReadCommand : IRequest;

public sealed class MarkAllNotificationsReadCommandHandler(
    IApplicationDbContext db,
    ICurrentUserService currentUser)
    : IRequestHandler<MarkAllNotificationsReadCommand>
{
    public async Task Handle(MarkAllNotificationsReadCommand request, CancellationToken cancellationToken)
    {
        var userId = currentUser.UserId ?? throw new ForbiddenAccessException();
        var unread = await db.Notifications
            .Where(n => n.UserId == userId && !n.IsRead)
            .ToListAsync(cancellationToken);

        foreach (var item in unread)
        {
            item.MarkRead();
        }

        await db.SaveChangesAsync(cancellationToken);
    }
}
