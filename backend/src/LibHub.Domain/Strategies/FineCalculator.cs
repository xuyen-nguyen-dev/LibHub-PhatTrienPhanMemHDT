using LibHub.Domain.Enums;

namespace LibHub.Domain.Strategies;

/// <summary>
/// Bộ điều phối áp dụng mọi chiến lược tính phạt phù hợp
/// (một lần trả có thể sinh nhiều khoản phạt, ví dụ vừa trễ hạn vừa làm hỏng/mất).
/// </summary>
public sealed class FineCalculator(IEnumerable<IFineStrategy> strategies)
{
    private readonly IReadOnlyList<IFineStrategy> _strategies = strategies.ToList();

    public IReadOnlyList<(FineReason Reason, decimal Amount)> CalculateAll(FineCalculationContext context)
    {
        var results = new List<(FineReason Reason, decimal Amount)>();
        foreach (var strategy in _strategies)
        {
            if (!strategy.IsApplicable(context))
            {
                continue;
            }

            var amount = strategy.Calculate(context);
            if (amount > 0m)
            {
                results.Add((strategy.Reason, amount));
            }
        }

        return results;
    }
}
