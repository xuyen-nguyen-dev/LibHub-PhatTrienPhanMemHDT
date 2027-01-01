using LibHub.Application.Common.Interfaces;
using LibHub.Domain.Entities;
using LibHub.Domain.Enums;
using LibHub.Domain.Interfaces;
using LibHub.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace LibHub.Infrastructure.BackgroundJobs;

public sealed class ReservationExpirationWorker(
    IServiceScopeFactory scopeFactory,
    ILogger<ReservationExpirationWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await ProcessCycleAsync(stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogError(ex, "Lỗi khi chạy background job xử lý hết hạn giữ chỗ và nhắc hạn.");
            }

            await Task.Delay(TimeSpan.FromMinutes(5), stoppingToken);
        }
    }

    public async Task ProcessCycleAsync(CancellationToken cancellationToken)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var clock = scope.ServiceProvider.GetRequiredService<IDateTimeProvider>();
        var settingsProvider = scope.ServiceProvider.GetRequiredService<ISystemSettingsProvider>();
        var settings = await settingsProvider.GetSettingsAsync(cancellationToken);
        var now = clock.UtcNow;

        // 1. QT08: Hết hạn giữ chỗ 48h -> chuyển cho người tiếp theo hoặc trả bản sao về Available
        var expiredReservations = await db.Reservations
            .Include(r => r.Book)
            .Include(r => r.AssignedCopy)
            .Where(r => r.Status == ReservationStatus.ReadyForPickup && r.HoldExpiresAt != null && r.HoldExpiresAt < now)
            .ToListAsync(cancellationToken);

        foreach (var expired in expiredReservations)
        {
            expired.MarkExpired();

            if (expired.AssignedCopy is not null && expired.AssignedCopy.Status == BookCopyStatus.Reserved)
            {
                var nextInQueue = await db.Reservations
                    .Include(r => r.Reader)
                    .Where(r => r.BookId == expired.BookId && r.Id != expired.Id && r.Status == ReservationStatus.Pending)
                    .OrderBy(r => r.CreatedAt)
                    .FirstOrDefaultAsync(cancellationToken);

                if (nextInQueue is not null)
                {
                    nextInQueue.AssignCopy(expired.AssignedCopy.Id, now, settings.ReservationHoldHours);
                    db.Notifications.Add(new Notification(
                        nextInQueue.Reader.UserId,
                        "Sách đặt trước đã sẵn sàng",
                        $"Cuốn \"{expired.Book.Title}\" ({expired.AssignedCopy.CopyCode}) đang được giữ cho bạn đến {nextInQueue.HoldExpiresAt!.Value.ToLocalTime():HH:mm dd/MM/yyyy}.",
                        NotificationType.ReservationReady,
                        now));
                }
                else
                {
                    expired.AssignedCopy.MarkAvailable();
                }
            }
        }

        // 2. Cập nhật trạng thái Overdue cho phiếu mượn quá hạn
        var overdueItems = await db.LoanItems
            .Where(i => i.Status == LoanItemStatus.Borrowed && i.DueDate < now)
            .ToListAsync(cancellationToken);

        foreach (var item in overdueItems)
        {
            item.MarkOverdueIfPastDue(now);
        }

        // 3. Cập nhật trạng thái thẻ thư viện hết hạn
        var expiredCards = await db.LibraryCards
            .Where(c => c.Status == CardStatus.Active && c.ExpiryDate < now)
            .ToListAsync(cancellationToken);

        foreach (var card in expiredCards)
        {
            card.MarkExpiredIfPastDue(now);
        }

        if (expiredReservations.Count > 0 || overdueItems.Count > 0 || expiredCards.Count > 0)
        {
            await db.SaveChangesAsync(cancellationToken);
            logger.LogInformation(
                "Background job hoàn tất: ExpiredReservations={ResCount}, OverdueItems={OverdueCount}, ExpiredCards={CardCount}",
                expiredReservations.Count, overdueItems.Count, expiredCards.Count);
        }
    }
}
