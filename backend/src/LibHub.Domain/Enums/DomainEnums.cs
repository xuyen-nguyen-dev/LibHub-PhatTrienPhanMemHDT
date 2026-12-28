namespace LibHub.Domain.Enums;

public enum UserRole
{
    Admin,
    Librarian,
    Reader
}

public enum CardStatus
{
    Active,
    Locked,
    Expired
}

public enum BookCopyStatus
{
    Available,
    Borrowed,
    Reserved,
    Lost,
    Damaged
}

public enum LoanItemStatus
{
    Borrowed,
    Returned,
    Overdue
}

public enum ReturnCondition
{
    Normal,
    Damaged,
    Lost
}

public enum ReservationStatus
{
    Pending,
    ReadyForPickup,
    Fulfilled,
    Expired,
    Cancelled
}

public enum FineReason
{
    Overdue,
    Damaged,
    Lost
}

public enum FineStatus
{
    Unpaid,
    Paid
}

public enum NotificationType
{
    DueSoon,
    Overdue,
    ReservationReady,
    CardExpiring,
    System
}
