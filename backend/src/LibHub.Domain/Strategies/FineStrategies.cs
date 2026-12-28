using LibHub.Domain.Enums;

namespace LibHub.Domain.Strategies;

/// <summary>
/// QT04: Phạt trễ hạn = Min(Ceil(số ngày trễ) × finePerDay, giá sách).
/// </summary>
public sealed class OverdueFineStrategy : IFineStrategy
{
    public FineReason Reason => FineReason.Overdue;

    public bool IsApplicable(FineCalculationContext context)
        => context.ReturnDate > context.DueDate && context.FinePerDay > 0 && context.BookPrice > 0;

    public decimal Calculate(FineCalculationContext context)
    {
        var overdueDays = Math.Max(1, (int)Math.Ceiling((context.ReturnDate - context.DueDate).TotalDays));
        return Math.Min(overdueDays * context.FinePerDay, context.BookPrice);
    }
}

/// <summary>
/// QT07: Phạt làm hỏng sách = Round(giá sách × damagedFineFactor).
/// </summary>
public sealed class DamagedFineStrategy : IFineStrategy
{
    public FineReason Reason => FineReason.Damaged;

    public bool IsApplicable(FineCalculationContext context)
        => context.Condition == ReturnCondition.Damaged && context.BookPrice > 0;

    public decimal Calculate(FineCalculationContext context)
        => Math.Round(context.BookPrice * context.DamagedFactor, 0, MidpointRounding.AwayFromZero);
}

/// <summary>
/// QT07: Phạt làm mất sách = Round(giá sách × lostFineFactor).
/// </summary>
public sealed class LostFineStrategy : IFineStrategy
{
    public FineReason Reason => FineReason.Lost;

    public bool IsApplicable(FineCalculationContext context)
        => context.Condition == ReturnCondition.Lost && context.BookPrice > 0;

    public decimal Calculate(FineCalculationContext context)
        => Math.Round(context.BookPrice * context.LostFactor, 0, MidpointRounding.AwayFromZero);
}
