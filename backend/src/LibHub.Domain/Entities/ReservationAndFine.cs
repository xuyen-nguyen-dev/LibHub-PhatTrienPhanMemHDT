using LibHub.Domain.Common;
using LibHub.Domain.Enums;

namespace LibHub.Domain.Entities;

public class Reservation : BaseEntity
{
    public Guid BookId { get; private set; }
    public Guid ReaderId { get; private set; }
    public Guid? AssignedCopyId { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime? HoldExpiresAt { get; private set; }
    public ReservationStatus Status { get; private set; } = ReservationStatus.Pending;

    public Book Book { get; private set; } = null!;
    public Reader Reader { get; private set; } = null!;
    public BookCopy? AssignedCopy { get; private set; }

    private Reservation() { }

    private Reservation(Guid bookId, Guid readerId, DateTime createdAt)
    {
        BookId = bookId;
        ReaderId = readerId;
        CreatedAt = createdAt;
        Status = ReservationStatus.Pending;
    }

    public Reservation(
        Guid id,
        Guid bookId,
        Guid readerId,
        Guid? assignedCopyId,
        DateTime createdAt,
        DateTime? holdExpiresAt,
        ReservationStatus status)
    {
        Id = id;
        BookId = bookId;
        ReaderId = readerId;
        AssignedCopyId = assignedCopyId;
        CreatedAt = createdAt;
        HoldExpiresAt = holdExpiresAt;
        Status = status;
    }

    /// <summary>
    /// QT08: Chỉ đặt trước khi đầu sách hết bản sao Available và bạn đọc chưa có đặt trước đang hoạt động cho đầu sách này.
    /// </summary>
    public static Reservation Create(
        Guid bookId,
        Guid readerId,
        int availableCopiesCount,
        bool hasExistingActiveReservation,
        DateTime utcNow)
    {
        if (availableCopiesCount > 0)
        {
            throw new DomainRuleException(
                DomainErrorCodes.CopiesStillAvailable,
                "Đầu sách này hiện vẫn còn bản sao có sẵn trên kệ, không cần đặt trước.");
        }

        if (hasExistingActiveReservation)
        {
            throw new DomainRuleException(
                DomainErrorCodes.DuplicateReservation,
                "Bạn đã đặt trước đầu sách này trong hàng chờ.");
        }

        return new Reservation(bookId, readerId, utcNow);
    }

    public void AssignCopy(Guid copyId, DateTime utcNow, int holdHours)
    {
        AssignedCopyId = copyId;
        Status = ReservationStatus.ReadyForPickup;
        HoldExpiresAt = utcNow.AddHours(holdHours);
    }

    public void MarkFulfilled() => Status = ReservationStatus.Fulfilled;

    public void MarkExpired() => Status = ReservationStatus.Expired;

    public void Cancel()
    {
        if (Status is ReservationStatus.Fulfilled or ReservationStatus.Expired or ReservationStatus.Cancelled)
        {
            throw new DomainRuleException(
                DomainErrorCodes.InvalidOperation,
                $"Không thể hủy yêu cầu đặt trước ở trạng thái '{Status}'.");
        }

        Status = ReservationStatus.Cancelled;
    }
}

public class Fine : BaseEntity
{
    public Guid ReaderId { get; private set; }
    public Guid LoanItemId { get; private set; }
    public FineReason Reason { get; private set; }
    public decimal Amount { get; private set; }
    public FineStatus Status { get; private set; } = FineStatus.Unpaid;
    public DateTime CreatedAt { get; private set; }
    public DateTime? PaidAt { get; private set; }
    public Guid? CollectedById { get; private set; }

    public Reader Reader { get; private set; } = null!;
    public LoanItem LoanItem { get; private set; } = null!;

    private Fine() { }

    public Fine(Guid readerId, Guid loanItemId, FineReason reason, decimal amount, DateTime utcNow)
    {
        if (amount <= 0)
        {
            throw new DomainRuleException(DomainErrorCodes.InvalidOperation, "Số tiền phạt phải lớn hơn 0.", 400);
        }

        ReaderId = readerId;
        LoanItemId = loanItemId;
        Reason = reason;
        Amount = amount;
        Status = FineStatus.Unpaid;
        CreatedAt = utcNow;
    }

    public Fine(
        Guid id,
        Guid readerId,
        Guid loanItemId,
        FineReason reason,
        decimal amount,
        FineStatus status,
        DateTime createdAt,
        DateTime? paidAt,
        Guid? collectedById)
    {
        Id = id;
        ReaderId = readerId;
        LoanItemId = loanItemId;
        Reason = reason;
        Amount = amount;
        Status = status;
        CreatedAt = createdAt;
        PaidAt = paidAt;
        CollectedById = collectedById;
    }

    public void MarkPaid(Guid librarianId, DateTime utcNow)
    {
        if (Status == FineStatus.Paid)
        {
            throw new DomainRuleException(DomainErrorCodes.InvalidOperation, "Khoản phạt này đã được thanh toán trước đó.");
        }

        Status = FineStatus.Paid;
        PaidAt = utcNow;
        CollectedById = librarianId;
    }
}
