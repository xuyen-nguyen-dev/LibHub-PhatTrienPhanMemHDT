using LibHub.Application.Common.Interfaces;
using LibHub.Domain.Enums;
using LibHub.Domain.Interfaces;
using LibHub.Domain.Strategies;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace LibHub.Application.Features.Reports;

public sealed record TopBookStatDto(string BookId, string Title, string AuthorName, int BorrowCount);
public sealed record TopReaderStatDto(string ReaderId, string FullName, string StudentCode, int BorrowCount);

public sealed record OverdueItemReportDto(
    string LoanItemId,
    string BookTitle,
    string CopyCode,
    string ReaderName,
    string Phone,
    string Email,
    DateTime DueDate,
    int OverdueDays,
    decimal EstimatedFine);

public sealed record MonthlyTrendDto(string Month, int Loans, int Returns);

public sealed record CategoryForecastDto(
    string CategoryName,
    int AvgMonthlyBorrows,
    int PredictedNextMonth,
    int CurrentAvailable,
    int RecommendedPurchase);

public sealed record DashboardReportDto(
    int ActiveLoans,
    int OverdueCount,
    decimal TotalFinesCollected,
    decimal TotalFinesUnpaid,
    int TotalBooks,
    int TotalReaders,
    IReadOnlyList<TopBookStatDto> TopBooks,
    IReadOnlyList<TopReaderStatDto> TopReaders,
    IReadOnlyList<OverdueItemReportDto> OverdueItems,
    IReadOnlyList<MonthlyTrendDto> MonthlyTrend,
    IReadOnlyList<CategoryForecastDto> CategoryForecast);

public sealed record GetDashboardStatsQuery(string? Range = "30d") : IRequest<DashboardReportDto>;

public sealed class GetDashboardStatsQueryHandler(
    IApplicationDbContext db,
    ISystemSettingsProvider settingsProvider,
    FineCalculator fineCalculator,
    IDateTimeProvider clock)
    : IRequestHandler<GetDashboardStatsQuery, DashboardReportDto>
{
    public async Task<DashboardReportDto> Handle(GetDashboardStatsQuery request, CancellationToken cancellationToken)
    {
        var now = clock.UtcNow;
        var settings = await settingsProvider.GetSettingsAsync(cancellationToken);

        var startDate = request.Range switch
        {
            "7d" => now.AddDays(-7),
            "12m" => now.AddMonths(-12),
            _ => now.AddDays(-30)
        };

        var activeLoans = await db.LoanItems.CountAsync(
            i => i.Status == LoanItemStatus.Borrowed || i.Status == LoanItemStatus.Overdue,
            cancellationToken);

        var overdueRaw = await db.LoanItems
            .AsNoTracking()
            .Where(i => i.Status != LoanItemStatus.Returned && i.DueDate < now)
            .OrderBy(i => i.DueDate)
            .Select(i => new
            {
                i.Id,
                BookTitle = i.BookCopy.Book.Title,
                BookPrice = i.BookCopy.Book.Price,
                CopyCode = i.BookCopy.CopyCode,
                ReaderName = i.Loan.Reader.FullName,
                Phone = i.Loan.Reader.Phone,
                Email = i.Loan.Reader.Email,
                i.DueDate
            })
            .ToListAsync(cancellationToken);

        var overdueItems = overdueRaw.Select(x =>
        {
            var days = Math.Max(1, (int)Math.Ceiling((now - x.DueDate).TotalDays));
            var estFine = fineCalculator.CalculateAll(new FineCalculationContext(
                x.BookPrice, x.DueDate, now, ReturnCondition.Normal, settings.FinePerDay, 0m, 0m))
                .Sum(f => f.Amount);
            return new OverdueItemReportDto(
                x.Id.ToString(),
                x.BookTitle,
                x.CopyCode,
                x.ReaderName,
                x.Phone,
                x.Email,
                x.DueDate,
                days,
                estFine);
        }).ToList();

        var totalFinesCollected = await db.Fines
            .Where(f => f.Status == FineStatus.Paid)
            .SumAsync(f => (decimal?)f.Amount, cancellationToken) ?? 0m;

        var totalFinesUnpaid = await db.Fines
            .Where(f => f.Status == FineStatus.Unpaid)
            .SumAsync(f => (decimal?)f.Amount, cancellationToken) ?? 0m;

        var totalBooks = await db.Books.CountAsync(b => !b.IsDeleted, cancellationToken);
        var totalReaders = await db.Readers.CountAsync(cancellationToken);

        var topBooksRaw = await db.LoanItems
            .AsNoTracking()
            .Where(i => i.Loan.BorrowDate >= startDate && !i.BookCopy.Book.IsDeleted)
            .Select(i => new
            {
                i.BookCopy.BookId,
                Title = i.BookCopy.Book.Title,
                AuthorName = i.BookCopy.Book.Author.Name
            })
            .GroupBy(x => new { x.BookId, x.Title, x.AuthorName })
            .Select(g => new
            {
                g.Key.BookId,
                g.Key.Title,
                g.Key.AuthorName,
                BorrowCount = g.Count()
            })
            .OrderByDescending(x => x.BorrowCount)
            .Take(5)
            .ToListAsync(cancellationToken);

        var topBooks = topBooksRaw
            .Select(x => new TopBookStatDto(x.BookId.ToString(), x.Title, x.AuthorName, x.BorrowCount))
            .ToList();

        var topReadersRaw = await db.LoanItems
            .AsNoTracking()
            .Where(i => i.Loan.BorrowDate >= startDate)
            .Select(i => new { i.Loan.ReaderId, i.Loan.Reader.FullName, i.Loan.Reader.StudentCode })
            .GroupBy(x => new { x.ReaderId, x.FullName, x.StudentCode })
            .Select(g => new
            {
                g.Key.ReaderId,
                g.Key.FullName,
                g.Key.StudentCode,
                BorrowCount = g.Count()
            })
            .OrderByDescending(x => x.BorrowCount)
            .Take(5)
            .ToListAsync(cancellationToken);

        var topReaders = topReadersRaw
            .Select(x => new TopReaderStatDto(x.ReaderId.ToString(), x.FullName, x.StudentCode, x.BorrowCount))
            .ToList();

        // Xu hướng 6 tháng gần nhất
        var sixMonthsAgo = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc).AddMonths(-5);
        var recentLoanDates = await db.LoanItems
            .AsNoTracking()
            .Where(i => i.Loan.BorrowDate >= sixMonthsAgo || (i.ReturnDate != null && i.ReturnDate >= sixMonthsAgo))
            .Select(i => new { i.Loan.BorrowDate, i.ReturnDate })
            .ToListAsync(cancellationToken);

        var monthlyTrend = new List<MonthlyTrendDto>();
        for (var offset = 5; offset >= 0; offset--)
        {
            var m = now.AddMonths(-offset);
            var loansInMonth = recentLoanDates.Count(x => x.BorrowDate.Year == m.Year && x.BorrowDate.Month == m.Month);
            var returnsInMonth = recentLoanDates.Count(x => x.ReturnDate.HasValue && x.ReturnDate.Value.Year == m.Year && x.ReturnDate.Value.Month == m.Month);
            monthlyTrend.Add(new MonthlyTrendDto($"T{m.Month}", loansInMonth, returnsInMonth));
        }

        // EXT-03: Dự báo nhu cầu bổ sung đầu sách theo thể loại
        var categories = await db.Categories
            .AsNoTracking()
            .Select(c => new
            {
                c.Id,
                c.Name,
                AvailableCopies = c.Books.Where(b => !b.IsDeleted).SelectMany(b => b.Copies).Count(cp => cp.Status == BookCopyStatus.Available),
                RecentBorrows = db.LoanItems.Count(i => i.BookCopy.Book.CategoryId == c.Id && i.Loan.BorrowDate >= now.AddDays(-90))
            })
            .ToListAsync(cancellationToken);

        var categoryForecast = categories.Select(c =>
        {
            var avgMonthly = Math.Max(1, (int)Math.Ceiling(c.RecentBorrows / 3.0));
            var predictedNext = (int)Math.Ceiling(avgMonthly * 1.15);
            var recommended = Math.Max(0, predictedNext - c.AvailableCopies);
            return new CategoryForecastDto(c.Name, avgMonthly, predictedNext, c.AvailableCopies, recommended);
        }).ToList();

        return new DashboardReportDto(
            activeLoans,
            overdueItems.Count,
            totalFinesCollected,
            totalFinesUnpaid,
            totalBooks,
            totalReaders,
            topBooks,
            topReaders,
            overdueItems,
            monthlyTrend,
            categoryForecast);
    }
}
