using LibHub.Domain.Entities;
using LibHub.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LibHub.Infrastructure.Persistence.Configurations;

public class LoanConfiguration : IEntityTypeConfiguration<Loan>
{
    public void Configure(EntityTypeBuilder<Loan> builder)
    {
        builder.ToTable("loans");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.ReaderId).HasColumnName("reader_id").IsRequired();
        builder.Property(x => x.LibrarianId).HasColumnName("librarian_id").IsRequired();
        builder.Property(x => x.BorrowDate).HasColumnName("borrow_date").IsRequired();
        builder.Property(x => x.Note).HasColumnName("note").HasMaxLength(500);

        builder.HasIndex(x => x.ReaderId);
        builder.HasIndex(x => x.BorrowDate);

        // Items là IReadOnlyCollection đóng gói: EF truy cập trực tiếp backing field _items
        builder.Navigation(x => x.Items).UsePropertyAccessMode(PropertyAccessMode.Field);

        builder.HasOne(x => x.Reader)
            .WithMany(r => r.Loans)
            .HasForeignKey(x => x.ReaderId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<ApplicationUser>()
            .WithMany()
            .HasForeignKey(x => x.LibrarianId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class LoanItemConfiguration : IEntityTypeConfiguration<LoanItem>
{
    public void Configure(EntityTypeBuilder<LoanItem> builder)
    {
        builder.ToTable("loan_items", t => t.HasCheckConstraint("ck_loan_items_renewal_count", "renewal_count BETWEEN 0 AND 5"));
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.LoanId).HasColumnName("loan_id").IsRequired();
        builder.Property(x => x.BookCopyId).HasColumnName("book_copy_id").IsRequired();
        builder.Property(x => x.DueDate).HasColumnName("due_date").IsRequired();
        builder.Property(x => x.ReturnDate).HasColumnName("return_date");
        builder.Property(x => x.RenewalCount).HasColumnName("renewal_count").IsRequired();
        builder.Property(x => x.Status).HasColumnName("status").HasConversion<string>().HasMaxLength(20).IsRequired();

        builder.HasIndex(x => new { x.Status, x.DueDate });

        builder.HasOne(x => x.Loan)
            .WithMany(l => l.Items)
            .HasForeignKey(x => x.LoanId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.BookCopy)
            .WithMany()
            .HasForeignKey(x => x.BookCopyId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class ReservationConfiguration : IEntityTypeConfiguration<Reservation>
{
    public void Configure(EntityTypeBuilder<Reservation> builder)
    {
        builder.ToTable("reservations");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.BookId).HasColumnName("book_id").IsRequired();
        builder.Property(x => x.ReaderId).HasColumnName("reader_id").IsRequired();
        builder.Property(x => x.AssignedCopyId).HasColumnName("assigned_copy_id");
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").IsRequired();
        builder.Property(x => x.HoldExpiresAt).HasColumnName("hold_expires_at");
        builder.Property(x => x.Status).HasColumnName("status").HasConversion<string>().HasMaxLength(20).IsRequired();

        builder.HasIndex(x => new { x.BookId, x.Status, x.CreatedAt });

        builder.HasOne(x => x.Book)
            .WithMany(b => b.Reservations)
            .HasForeignKey(x => x.BookId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Reader)
            .WithMany(r => r.Reservations)
            .HasForeignKey(x => x.ReaderId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.AssignedCopy)
            .WithMany()
            .HasForeignKey(x => x.AssignedCopyId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}

public class FineConfiguration : IEntityTypeConfiguration<Fine>
{
    public void Configure(EntityTypeBuilder<Fine> builder)
    {
        builder.ToTable("fines");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.ReaderId).HasColumnName("reader_id").IsRequired();
        builder.Property(x => x.LoanItemId).HasColumnName("loan_item_id").IsRequired();
        builder.Property(x => x.Reason).HasColumnName("reason").HasConversion<string>().HasMaxLength(20).IsRequired();
        builder.Property(x => x.Amount).HasColumnName("amount").HasPrecision(12, 2).IsRequired();
        builder.Property(x => x.Status).HasColumnName("status").HasConversion<string>().HasMaxLength(20).IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").IsRequired();
        builder.Property(x => x.PaidAt).HasColumnName("paid_at");
        builder.Property(x => x.CollectedById).HasColumnName("collected_by_id");

        builder.HasIndex(x => new { x.ReaderId, x.Status });

        builder.HasOne(x => x.Reader)
            .WithMany(r => r.Fines)
            .HasForeignKey(x => x.ReaderId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.LoanItem)
            .WithMany(i => i.Fines)
            .HasForeignKey(x => x.LoanItemId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class NotificationConfiguration : IEntityTypeConfiguration<Notification>
{
    public void Configure(EntityTypeBuilder<Notification> builder)
    {
        builder.ToTable("notifications");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.UserId).HasColumnName("user_id").IsRequired();
        builder.Property(x => x.Title).HasColumnName("title").HasMaxLength(200).IsRequired();
        builder.Property(x => x.Message).HasColumnName("message").HasMaxLength(1000).IsRequired();
        builder.Property(x => x.Type).HasColumnName("type").HasConversion<string>().HasMaxLength(30).IsRequired();
        builder.Property(x => x.IsRead).HasColumnName("is_read").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").IsRequired();

        builder.HasIndex(x => new { x.UserId, x.IsRead, x.CreatedAt });
    }
}

public class SystemSettingConfiguration : IEntityTypeConfiguration<SystemSetting>
{
    public void Configure(EntityTypeBuilder<SystemSetting> builder)
    {
        builder.ToTable("system_settings");
        builder.HasKey(x => x.Key);
        builder.Property(x => x.Key).HasColumnName("key").HasMaxLength(100);
        builder.Property(x => x.Value).HasColumnName("value").HasMaxLength(255).IsRequired();
        builder.Property(x => x.Description).HasColumnName("description").HasMaxLength(500).IsRequired();
    }
}

public class RefreshTokenConfiguration : IEntityTypeConfiguration<RefreshToken>
{
    public void Configure(EntityTypeBuilder<RefreshToken> builder)
    {
        builder.ToTable("refresh_tokens");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.UserId).HasColumnName("user_id").IsRequired();
        builder.Property(x => x.TokenHash).HasColumnName("token_hash").HasMaxLength(128).IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").IsRequired();
        builder.Property(x => x.ExpiresAt).HasColumnName("expires_at").IsRequired();
        builder.Property(x => x.RevokedAt).HasColumnName("revoked_at");
        builder.Property(x => x.ReplacedByTokenHash).HasColumnName("replaced_by_token");

        builder.HasIndex(x => x.TokenHash);
        builder.HasIndex(x => x.UserId);
    }
}
