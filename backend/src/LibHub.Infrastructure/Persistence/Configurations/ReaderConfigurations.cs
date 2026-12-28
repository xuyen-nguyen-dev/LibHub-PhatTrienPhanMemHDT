using LibHub.Domain.Entities;
using LibHub.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LibHub.Infrastructure.Persistence.Configurations;

public class ApplicationUserConfiguration : IEntityTypeConfiguration<ApplicationUser>
{
    public void Configure(EntityTypeBuilder<ApplicationUser> builder)
    {
        builder.Property(x => x.FullName).HasMaxLength(120).IsRequired();
        builder.Property(x => x.Role).HasMaxLength(30).IsRequired();
        builder.Property(x => x.IsActive).HasDefaultValue(true).IsRequired();
        builder.Property(x => x.CreatedAt).IsRequired();
    }
}

public class ReaderConfiguration : IEntityTypeConfiguration<Reader>
{
    public void Configure(EntityTypeBuilder<Reader> builder)
    {
        builder.ToTable("readers");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.UserId).HasColumnName("user_id").IsRequired();
        builder.Property(x => x.StudentCode).HasColumnName("student_code").HasMaxLength(20).IsRequired();
        builder.Property(x => x.FullName).HasColumnName("full_name").HasMaxLength(120).IsRequired();
        builder.Property(x => x.ClassName).HasColumnName("class_name").HasMaxLength(50).IsRequired();
        builder.Property(x => x.Email).HasColumnName("email").HasMaxLength(150).IsRequired();
        builder.Property(x => x.Phone).HasColumnName("phone").HasMaxLength(15).IsRequired();
        builder.Property(x => x.OverdueRate).HasColumnName("overdue_rate").HasDefaultValue(0d).IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at");

        builder.HasIndex(x => x.UserId).IsUnique();
        builder.HasIndex(x => x.StudentCode).IsUnique();
        builder.HasIndex(x => x.FullName);

        builder.HasOne<ApplicationUser>()
            .WithOne()
            .HasForeignKey<Reader>(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class LibraryCardConfiguration : IEntityTypeConfiguration<LibraryCard>
{
    public void Configure(EntityTypeBuilder<LibraryCard> builder)
    {
        builder.ToTable("library_cards");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.ReaderId).HasColumnName("reader_id").IsRequired();
        builder.Property(x => x.CardNumber).HasColumnName("card_number").HasMaxLength(20).IsRequired();
        builder.Property(x => x.IssuedDate).HasColumnName("issued_date").IsRequired();
        builder.Property(x => x.ExpiryDate).HasColumnName("expiry_date").IsRequired();
        builder.Property(x => x.Status).HasColumnName("status").HasConversion<string>().HasMaxLength(20).IsRequired();

        builder.HasIndex(x => x.ReaderId).IsUnique();
        builder.HasIndex(x => x.CardNumber).IsUnique();

        builder.HasOne(x => x.Reader)
            .WithOne(r => r.LibraryCard)
            .HasForeignKey<LibraryCard>(x => x.ReaderId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
