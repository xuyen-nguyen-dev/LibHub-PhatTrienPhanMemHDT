using LibHub.Domain.Common;
using LibHub.Domain.Enums;

namespace LibHub.Domain.Entities;

public class Book : AuditableEntity
{
    public string Isbn { get; private set; } = string.Empty;
    public string Title { get; private set; } = string.Empty;
    public Guid AuthorId { get; private set; }
    public Guid CategoryId { get; private set; }
    public string Publisher { get; private set; } = string.Empty;
    public int PublishYear { get; private set; }
    public decimal Price { get; private set; }
    public string? CoverUrl { get; private set; }
    public string? Description { get; private set; }
    public bool IsDeleted { get; private set; }

    public Author Author { get; private set; } = null!;
    public Category Category { get; private set; } = null!;
    public ICollection<BookCopy> Copies { get; private set; } = new List<BookCopy>();
    public ICollection<Reservation> Reservations { get; private set; } = new List<Reservation>();

    private Book() { }

    public Book(
        string isbn,
        string title,
        Guid authorId,
        Guid categoryId,
        string publisher,
        int publishYear,
        decimal price,
        string? coverUrl = null,
        string? description = null)
    {
        ApplyDetails(isbn, title, authorId, categoryId, publisher, publishYear, price, coverUrl, description);
    }

    public Book(
        Guid id,
        string isbn,
        string title,
        Guid authorId,
        Guid categoryId,
        string publisher,
        int publishYear,
        decimal price,
        string? coverUrl = null,
        string? description = null)
        : this(isbn, title, authorId, categoryId, publisher, publishYear, price, coverUrl, description)
    {
        Id = id;
    }

    /// <summary>
    /// Cập nhật thông tin đầu sách. Thời điểm cập nhật do tầng gọi cung cấp (IDateTimeProvider)
    /// để entity không phụ thuộc đồng hồ hệ thống và dễ kiểm thử.
    /// </summary>
    public void Update(
        string isbn,
        string title,
        Guid authorId,
        Guid categoryId,
        string publisher,
        int publishYear,
        decimal price,
        string? coverUrl,
        string? description,
        DateTime utcNow)
    {
        ApplyDetails(isbn, title, authorId, categoryId, publisher, publishYear, price, coverUrl, description);
        UpdatedAt = utcNow;
    }

    private void ApplyDetails(
        string isbn,
        string title,
        Guid authorId,
        Guid categoryId,
        string publisher,
        int publishYear,
        decimal price,
        string? coverUrl,
        string? description)
    {
        if (price < 0)
        {
            throw new DomainRuleException(DomainErrorCodes.InvalidOperation, "Giá sách không được nhỏ hơn 0.", 400);
        }

        Isbn = isbn.Trim();
        Title = title.Trim();
        AuthorId = authorId;
        CategoryId = categoryId;
        Publisher = publisher.Trim();
        PublishYear = publishYear;
        Price = price;
        CoverUrl = string.IsNullOrWhiteSpace(coverUrl) ? null : coverUrl.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
    }

    /// <summary>
    /// QT10: Không thể xóa đầu sách khi còn bản sao đang được mượn hoặc đặt trước.
    /// </summary>
    public void EnsureCanDelete()
    {
        if (Copies.Any(c => c.Status is BookCopyStatus.Borrowed or BookCopyStatus.Reserved))
        {
            throw new DomainRuleException(
                DomainErrorCodes.BookInUse,
                $"Không thể xóa đầu sách '{Title}' vì đang có bản sao được mượn hoặc giữ chỗ đặt trước.");
        }
    }

    public void SoftDelete(DateTime utcNow)
    {
        EnsureCanDelete();
        IsDeleted = true;
        UpdatedAt = utcNow;
    }
}

public class BookCopy : BaseEntity
{
    public Guid BookId { get; private set; }
    public string CopyCode { get; private set; } = string.Empty;
    public string ShelfLocation { get; private set; } = string.Empty;
    public BookCopyStatus Status { get; private set; } = BookCopyStatus.Available;

    // Mapped to PostgreSQL system column 'xmin' for optimistic concurrency
    public uint Version { get; private set; }

    public Book Book { get; private set; } = null!;

    private BookCopy() { }

    public BookCopy(Guid bookId, string copyCode, string shelfLocation, BookCopyStatus status = BookCopyStatus.Available)
    {
        BookId = bookId;
        CopyCode = copyCode.Trim();
        ShelfLocation = shelfLocation.Trim();
        Status = status;
    }

    public BookCopy(Guid id, Guid bookId, string copyCode, string shelfLocation, BookCopyStatus status = BookCopyStatus.Available)
        : this(bookId, copyCode, shelfLocation, status)
    {
        Id = id;
    }

    /// <summary>
    /// QT06: Chỉ bản sao có trạng thái Available (hoặc Reserved cho đúng bạn đọc đang giữ chỗ ReadyForPickup) mới được mượn.
    /// </summary>
    public void EnsureBorrowable(Guid readerId, Reservation? readyReservation)
    {
        if (Status == BookCopyStatus.Available)
        {
            return;
        }

        if (Status == BookCopyStatus.Reserved &&
            readyReservation is not null &&
            readyReservation.ReaderId == readerId &&
            readyReservation.AssignedCopyId == Id &&
            readyReservation.Status == ReservationStatus.ReadyForPickup)
        {
            return;
        }

        throw new DomainRuleException(
            DomainErrorCodes.CopyNotAvailable,
            $"Bản sao '{CopyCode}' hiện có trạng thái '{Status}', không thể mượn.");
    }

    public void MarkBorrowed() => Status = BookCopyStatus.Borrowed;
    public void MarkAvailable() => Status = BookCopyStatus.Available;
    public void MarkReserved() => Status = BookCopyStatus.Reserved;
    public void MarkDamaged() => Status = BookCopyStatus.Damaged;
    public void MarkLost() => Status = BookCopyStatus.Lost;

    public void Update(BookCopyStatus status, string? shelfLocation)
    {
        Status = status;
        if (!string.IsNullOrWhiteSpace(shelfLocation))
        {
            ShelfLocation = shelfLocation.Trim();
        }
    }
}
