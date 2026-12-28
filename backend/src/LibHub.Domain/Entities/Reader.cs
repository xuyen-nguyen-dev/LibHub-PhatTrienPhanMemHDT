using LibHub.Domain.Common;
using LibHub.Domain.Enums;

namespace LibHub.Domain.Entities;

public class Reader : AuditableEntity
{
    public Guid UserId { get; private set; }
    public string StudentCode { get; private set; } = string.Empty;
    public string FullName { get; private set; } = string.Empty;
    public string ClassName { get; private set; } = string.Empty;
    public string Email { get; private set; } = string.Empty;
    public string Phone { get; private set; } = string.Empty;
    public double OverdueRate { get; private set; }

    public LibraryCard LibraryCard { get; private set; } = null!;
    public ICollection<Loan> Loans { get; private set; } = new List<Loan>();
    public ICollection<Fine> Fines { get; private set; } = new List<Fine>();
    public ICollection<Reservation> Reservations { get; private set; } = new List<Reservation>();

    private Reader() { }

    public Reader(Guid userId, string studentCode, string fullName, string className, string email, string phone, double overdueRate = 0)
    {
        UserId = userId;
        StudentCode = studentCode.Trim();
        FullName = fullName.Trim();
        ClassName = className.Trim();
        Email = email.Trim();
        Phone = phone.Trim();
        OverdueRate = overdueRate;
    }

    public Reader(Guid id, Guid userId, string studentCode, string fullName, string className, string email, string phone, double overdueRate = 0)
        : this(userId, studentCode, fullName, className, email, phone, overdueRate)
    {
        Id = id;
    }

    public void UpdateProfile(string studentCode, string fullName, string className, string email, string phone, DateTime utcNow)
    {
        StudentCode = studentCode.Trim();
        FullName = fullName.Trim();
        ClassName = className.Trim();
        Email = email.Trim();
        Phone = phone.Trim();
        UpdatedAt = utcNow;
    }

    public void AssignCard(LibraryCard card)
    {
        LibraryCard = card;
    }

    public void UpdateOverdueRate(double rate)
    {
        OverdueRate = Math.Clamp(Math.Round(rate, 2), 0d, 1d);
    }

    /// <summary>
    /// Kiểm tra điều kiện mượn sách tổng hợp: QT02 (Thẻ hợp lệ), QT05 (Không nợ phạt), QT01 (Giới hạn số sách đang mượn).
    /// </summary>
    public void EnsureCanBorrow(int requestedCount, int activeLoansCount, decimal unpaidFineTotal, int maxBooksPerReader, DateTime utcNow)
    {
        if (LibraryCard is null)
        {
            throw new DomainRuleException(DomainErrorCodes.CardInactive, "Bạn đọc chưa được cấp thẻ thư viện.");
        }

        LibraryCard.EnsureValidForBorrow(utcNow);

        if (unpaidFineTotal > 0)
        {
            throw new DomainRuleException(
                DomainErrorCodes.UnpaidFines,
                $"Bạn đọc còn khoản phạt chưa thanh toán ({unpaidFineTotal:N0} đ). Vui lòng nộp phạt trước khi mượn sách.");
        }

        if (requestedCount <= 0 || activeLoansCount + requestedCount > maxBooksPerReader)
        {
            throw new DomainRuleException(
                DomainErrorCodes.MaxLoanExceeded,
                $"Vượt quá giới hạn mượn tối đa {maxBooksPerReader} cuốn cùng lúc (đang mượn {activeLoansCount}, yêu cầu {requestedCount}).");
        }
    }
}

public class LibraryCard : BaseEntity
{
    public Guid ReaderId { get; private set; }
    public string CardNumber { get; private set; } = string.Empty;
    public DateTime IssuedDate { get; private set; }
    public DateTime ExpiryDate { get; private set; }
    public CardStatus Status { get; private set; } = CardStatus.Active;

    public Reader Reader { get; private set; } = null!;

    private LibraryCard() { }

    public LibraryCard(Guid readerId, string cardNumber, DateTime issuedDate, DateTime expiryDate, CardStatus status = CardStatus.Active)
    {
        ReaderId = readerId;
        CardNumber = cardNumber.Trim();
        IssuedDate = issuedDate;
        ExpiryDate = expiryDate;
        Status = status;
    }

    public LibraryCard(Guid id, Guid readerId, string cardNumber, DateTime issuedDate, DateTime expiryDate, CardStatus status = CardStatus.Active)
        : this(readerId, cardNumber, issuedDate, expiryDate, status)
    {
        Id = id;
    }

    /// <summary>
    /// QT02: Thẻ thư viện phải ở trạng thái Active và chưa hết hạn.
    /// </summary>
    public void EnsureValidForBorrow(DateTime utcNow)
    {
        if (Status == CardStatus.Locked)
        {
            throw new DomainRuleException(
                DomainErrorCodes.CardInactive,
                $"Thẻ thư viện '{CardNumber}' đang bị khóa.");
        }

        if (Status == CardStatus.Expired || ExpiryDate < utcNow)
        {
            throw new DomainRuleException(
                DomainErrorCodes.CardExpired,
                $"Thẻ thư viện '{CardNumber}' đã hết hạn vào {ExpiryDate:dd/MM/yyyy}.");
        }
    }

    public void Lock() => Status = CardStatus.Locked;

    public void Unlock(DateTime utcNow)
    {
        Status = ExpiryDate < utcNow ? CardStatus.Expired : CardStatus.Active;
    }

    public void Renew(int extendMonths, DateTime utcNow)
    {
        var months = extendMonths > 0 ? extendMonths : 12;
        var baseDate = ExpiryDate > utcNow ? ExpiryDate : utcNow;
        ExpiryDate = baseDate.AddMonths(months);
        Status = CardStatus.Active;
    }

    public void MarkExpiredIfPastDue(DateTime utcNow)
    {
        if (Status == CardStatus.Active && ExpiryDate < utcNow)
        {
            Status = CardStatus.Expired;
        }
    }
}
