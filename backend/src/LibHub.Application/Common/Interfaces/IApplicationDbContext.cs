using LibHub.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace LibHub.Application.Common.Interfaces;

public interface IApplicationDbContext
{
    DbSet<Author> Authors { get; }
    DbSet<Category> Categories { get; }
    DbSet<Book> Books { get; }
    DbSet<BookCopy> BookCopies { get; }
    DbSet<Reader> Readers { get; }
    DbSet<LibraryCard> LibraryCards { get; }
    DbSet<Loan> Loans { get; }
    DbSet<LoanItem> LoanItems { get; }
    DbSet<Reservation> Reservations { get; }
    DbSet<Fine> Fines { get; }
    DbSet<Notification> Notifications { get; }
    DbSet<SystemSetting> SystemSettings { get; }
    DbSet<RefreshToken> RefreshTokens { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
    Task<BookCopy?> GetBookCopyForUpdateAsync(string copyCode, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<BookCopy>> GetBookCopiesForUpdateAsync(IReadOnlyList<string> copyCodes, CancellationToken cancellationToken = default);
}
