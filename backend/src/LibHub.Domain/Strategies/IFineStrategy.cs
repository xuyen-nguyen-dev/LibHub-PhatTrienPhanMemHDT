using LibHub.Domain.Enums;

namespace LibHub.Domain.Strategies;

/// <summary>
/// Ngữ cảnh dữ liệu đầu vào cho chiến lược tính tiền phạt khi trả sách.
/// </summary>
public sealed record FineCalculationContext(
    decimal BookPrice,
    DateTime DueDate,
    DateTime ReturnDate,
    ReturnCondition Condition,
    decimal FinePerDay,
    decimal DamagedFactor,
    decimal LostFactor);

/// <summary>
/// Giao diện Strategy tính tiền phạt theo từng lý do vi phạm (QT04, QT07).
/// </summary>
public interface IFineStrategy
{
    FineReason Reason { get; }
    bool IsApplicable(FineCalculationContext context);
    decimal Calculate(FineCalculationContext context);
}
