using LibHub.Domain.Common;
using LibHub.Domain.Enums;

namespace LibHub.Domain.Entities;

public class Loan : BaseEntity
{
    public Guid ReaderId { get; private set; }
    public Guid LibrarianId { get; private set; }
    public DateTime BorrowDate { get; private set; }
    public string? Note { get; private set; }

    public Reader Reader { get; private set; } = null!;
    private readonly List<LoanItem> _items = [];

    /// <summary>
    /// Danh sách bản sao trong phiếu mượn (chỉ đọc); chỉ aggregate Loan được phép thêm mục.
    /// </summary>
    public IReadOnlyCollection<LoanItem> Items => _items.AsReadOnly();

    private Loan() { }

    private Loan(Guid readerId, Guid librarianId, DateTime borrowDate, string? note)
    {
        ReaderId = readerId;
        LibrarianId = librarianId;
        BorrowDate = borrowDate;
        Note = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
    }

    public Loan(Guid id, Guid readerId, Guid librarianId, DateTime borrowDate, string? note)
        : this(readerId, librarianId, borrowDate, note)
    {
        Id = id;
    }

    /// <summary>
    /// Tạo phiếu mượn mới: kiểm tra QT01, QT02, QT05, QT06 và cập nhật trạng thái bản sao + đặt trước.
    /// </summary>
    public static Loan Create(
        Reader reader,
        Guid librarianId,
        IReadOnlyList<BookCopy> copies,
        int activeLoansCount,
        decimal unpaidFineTotal,
        int maxBooksPerReader,
        int defaultLoanDays,
        DateTime utcNow,
        string? note = null,
        IReadOnlyList<Reservation>? readyReservations = null)
    {
        reader.EnsureCanBorrow(copies.Count, activeLoansCount, unpaidFineTotal, maxBooksPerReader, utcNow);

        var loan = new Loan(reader.Id, librarianId, utcNow, note);
        var dueDate = utcNow.AddDays(defaultLoanDays);

        foreach (var copy in copies)
        {
            var matchedReservation = readyReservations?.FirstOrDefault(r =>
                r.AssignedCopyId == copy.Id &&
                r.ReaderId == reader.Id &&
                r.Status == ReservationStatus.ReadyForPickup);

            copy.EnsureBorrowable(reader.Id, matchedReservation);
            copy.MarkBorrowed();
            matchedReservation?.MarkFulfilled();

            loan._items.Add(new LoanItem(loan.Id, copy.Id, dueDate));
        }

        return loan;
    }
}

public class LoanItem : BaseEntity
{
    public Guid LoanId { get; private set; }
    public Guid BookCopyId { get; private set; }
    public DateTime DueDate { get; private set; }
    public DateTime? ReturnDate { get; private set; }
    public int RenewalCount { get; private set; }
    public LoanItemStatus Status { get; private set; } = LoanItemStatus.Borrowed;

    public Loan Loan { get; private set; } = null!;
    public BookCopy BookCopy { get; private set; } = null!;
    public ICollection<Fine> Fines { get; private set; } = new List<Fine>();

    private LoanItem() { }

    public LoanItem(Guid loanId, Guid bookCopyId, DateTime dueDate)
    {
        LoanId = loanId;
        BookCopyId = bookCopyId;
        DueDate = dueDate;
        RenewalCount = 0;
        Status = LoanItemStatus.Borrowed;
    }

    public LoanItem(
        Guid id,
        Guid loanId,
        Guid bookCopyId,
        DateTime dueDate,
        DateTime? returnDate,
        int renewalCount,
        LoanItemStatus status)
    {
        Id = id;
        LoanId = loanId;
        BookCopyId = bookCopyId;
        DueDate = dueDate;
        ReturnDate = returnDate;
        RenewalCount = renewalCount;
        Status = status;
    }

    /// <summary>
    /// QT03: Gia hạn sách tối đa maxRenewals lần (mặc định 2), chỉ khi chưa trả, chưa quá hạn,
    /// thẻ còn hiệu lực, không có phạt chưa đóng và đầu sách không có người đặt trước.
    /// </summary>
    public void Renew(
        DateTime utcNow,
        int defaultLoanDays,
        int maxRenewals,
        bool hasPendingReservations,
        LibraryCard card,
        decimal unpaidFineTotal)
    {
        if (Status == LoanItemStatus.Returned)
        {
            throw new DomainRuleException(DomainErrorCodes.AlreadyReturned, "Sách đã được trả, không thể gia hạn.");
        }

        card.EnsureValidForBorrow(utcNow);

        if (unpaidFineTotal > 0)
        {
            throw new DomainRuleException(DomainErrorCodes.UnpaidFines, "Bạn đọc có khoản phạt chưa thanh toán, không thể gia hạn.");
        }

        if (Status == LoanItemStatus.Overdue || DueDate < utcNow)
        {
            throw new DomainRuleException(DomainErrorCodes.LoanOverdueRenew, "Sách đã quá hạn trả, không thể gia hạn.");
        }

        if (RenewalCount >= maxRenewals)
        {
            throw new DomainRuleException(
                DomainErrorCodes.RenewalLimitReached,
                $"Mỗi cuốn sách chỉ được gia hạn tối đa {maxRenewals} lần.");
        }

        if (hasPendingReservations)
        {
            throw new DomainRuleException(
                DomainErrorCodes.BookHasReservation,
                "Đầu sách này hiện đang có bạn đọc khác đặt trước, không thể gia hạn.");
        }

        RenewalCount += 1;
        DueDate = DueDate.AddDays(defaultLoanDays);
    }

    /// <summary>
    /// QT11: Chống trả trùng lặp (Idempotency).
    /// </summary>
    public void MarkReturned(DateTime utcNow)
    {
        if (Status == LoanItemStatus.Returned)
        {
            throw new DomainRuleException(
                DomainErrorCodes.AlreadyReturned,
                "Bản sao này đã được ghi nhận trả trước đó.");
        }

        ReturnDate = utcNow;
        Status = LoanItemStatus.Returned;
    }

    public void MarkOverdueIfPastDue(DateTime utcNow)
    {
        if (Status == LoanItemStatus.Borrowed && DueDate < utcNow)
        {
            Status = LoanItemStatus.Overdue;
        }
    }
}
