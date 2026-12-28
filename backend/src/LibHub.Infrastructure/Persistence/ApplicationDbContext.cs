using System.Reflection;
using LibHub.Application.Common.Interfaces;
using LibHub.Domain.Entities;
using LibHub.Domain.Interfaces;
using LibHub.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace LibHub.Infrastructure.Persistence;

public class ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
    : IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>(options),
      IApplicationDbContext,
      IUnitOfWork
{
    private IDbContextTransaction? _currentTransaction;

    public DbSet<Author> Authors => Set<Author>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Book> Books => Set<Book>();
    public DbSet<BookCopy> BookCopies => Set<BookCopy>();
    public DbSet<Reader> Readers => Set<Reader>();
    public DbSet<LibraryCard> LibraryCards => Set<LibraryCard>();
    public DbSet<Loan> Loans => Set<Loan>();
    public DbSet<LoanItem> LoanItems => Set<LoanItem>();
    public DbSet<Reservation> Reservations => Set<Reservation>();
    public DbSet<Fine> Fines => Set<Fine>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<SystemSetting> SystemSettings => Set<SystemSetting>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.ApplyConfigurationsFromAssembly(Assembly.GetExecutingAssembly());
    }

    public async Task BeginTransactionAsync(CancellationToken cancellationToken = default)
    {
        if (_currentTransaction is not null || !Database.IsRelational())
        {
            return;
        }

        _currentTransaction = await Database.BeginTransactionAsync(cancellationToken);
    }

    public async Task CommitTransactionAsync(CancellationToken cancellationToken = default)
    {
        if (_currentTransaction is null)
        {
            return;
        }

        try
        {
            await _currentTransaction.CommitAsync(cancellationToken);
        }
        finally
        {
            await _currentTransaction.DisposeAsync();
            _currentTransaction = null;
        }
    }

    public async Task RollbackTransactionAsync(CancellationToken cancellationToken = default)
    {
        if (_currentTransaction is null)
        {
            return;
        }

        try
        {
            await _currentTransaction.RollbackAsync(cancellationToken);
        }
        finally
        {
            await _currentTransaction.DisposeAsync();
            _currentTransaction = null;
        }
    }

    public async Task<BookCopy?> GetBookCopyForUpdateAsync(string copyCode, CancellationToken cancellationToken = default)
    {
        if (Database.IsNpgsql())
        {
            return await BookCopies
                // Phải select tường minh cột hệ thống 'xmin' vì 'SELECT *' không bao gồm system columns,
                // trong khi EF map 'xmin' thành concurrency token của BookCopy.
                .FromSqlInterpolated($"SELECT *, xmin FROM book_copies WHERE LOWER(copy_code) = LOWER({copyCode}) FOR UPDATE")
                .FirstOrDefaultAsync(cancellationToken);
        }

        return await BookCopies
            .FirstOrDefaultAsync(c => c.CopyCode.ToLower() == copyCode.ToLower(), cancellationToken);
    }

    public async Task<IReadOnlyList<BookCopy>> GetBookCopiesForUpdateAsync(
        IReadOnlyList<string> copyCodes,
        CancellationToken cancellationToken = default)
    {
        if (copyCodes.Count == 0)
        {
            return [];
        }

        var lowerCodes = copyCodes.Select(c => c.ToLowerInvariant()).OrderBy(c => c).ToArray();

        if (Database.IsNpgsql())
        {
            // Khóa các dòng theo thứ tự cố định (ORDER BY copy_code) để ngăn deadlock giữa 2 giao dịch song song
            return await BookCopies
                .FromSqlInterpolated($"SELECT *, xmin FROM book_copies WHERE LOWER(copy_code) = ANY({lowerCodes}) ORDER BY copy_code FOR UPDATE")
                .ToListAsync(cancellationToken);
        }

        return await BookCopies
            .Where(c => lowerCodes.Contains(c.CopyCode.ToLower()))
            .OrderBy(c => c.CopyCode)
            .ToListAsync(cancellationToken);
    }
}
