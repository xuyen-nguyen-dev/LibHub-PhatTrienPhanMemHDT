import * as React from 'react';
import { RefreshCw, CalendarClock } from 'lucide-react';
import { useMyLoans, useRenewLoanItemMutation } from '@/features/loans/hooks/useLoans';
import { SegmentedControl } from '@/shared/components/ui/SegmentedControl';
import { StatusBadge } from '@/shared/components/common/StatusBadge';
import { Button } from '@/shared/components/ui/Button';
import { Badge } from '@/shared/components/ui/Badge';
import { EmptyState } from '@/shared/components/common/EmptyState';
import { ErrorFallback } from '@/shared/components/common/ErrorFallback';
import { formatDate } from '@/shared/utils/formatDate';
import { Skeleton } from '@/shared/components/ui/Controls';
import { usePageHeader } from '@/shared/hooks/usePageHeader';

export function MyLoansPage() {
  const [filter, setFilter] = React.useState<'active' | 'returned'>('active');
  const { data: loans = [], isLoading, isError, error, refetch } = useMyLoans();
  const renewMutation = useRenewLoanItemMutation();

  usePageHeader(
    'Sách đang mượn & Lịch sử',
    'Theo dõi hạn trả và gia hạn trực tuyến tối đa 2 lần (QT03) khi sách chưa quá hạn và không có người đặt trước.'
  );

  const allItems = React.useMemo(
    () =>
      loans.flatMap((loan) =>
        loan.items.map((item) => ({
          ...item,
          borrowDate: loan.borrowDate,
        }))
      ),
    [loans]
  );

  const activeItems = allItems.filter((i) => i.status !== 'Returned');
  const returnedItems = allItems.filter((i) => i.status === 'Returned');
  const visibleItems = filter === 'active' ? activeItems : returnedItems;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2.5">
        <SegmentedControl
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'active', label: 'Đang mượn', count: activeItems.length },
            { value: 'returned', label: 'Đã trả', count: returnedItems.length },
          ]}
        />
      </div>

      {isError ? (
        <ErrorFallback error={error} onRetry={refetch} />
      ) : isLoading ? (
        <div className="space-y-2.5">
          <Skeleton className="h-22 w-full rounded-2xl" />
          <Skeleton className="h-22 w-full rounded-2xl" />
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="swift-card">
          <EmptyState
            title={filter === 'active' ? 'Bạn chưa mượn cuốn sách nào' : 'Chưa có lịch sử trả sách'}
            description="Tra cứu danh mục sách và xuất trình thẻ QR động tại quầy để mượn tài liệu."
          />
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleItems.map((item) => (
            <div
              key={item.id}
              className="swift-card p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={item.status} />
                  <span className="font-mono text-[12px] text-[var(--sys-label-tertiary)]">
                    {item.copyCode}
                  </span>
                  {item.status !== 'Returned' && (
                    <Badge tone={item.isOverdue ? 'red' : item.daysRemaining <= 2 ? 'orange' : 'blue'}>
                      <CalendarClock className="h-3 w-3" />
                      {item.isOverdue
                        ? `Quá hạn ${Math.abs(item.daysRemaining)} ngày`
                        : `Còn ${item.daysRemaining} ngày`}
                    </Badge>
                  )}
                </div>

                <h3 className="text-[16px] font-semibold text-[var(--sys-label)] truncate">
                  {item.bookTitle}
                </h3>

                <div className="text-[12.5px] text-[var(--sys-label-secondary)] tabular-nums flex flex-wrap gap-x-4 gap-y-1">
                  <span>Ngày mượn: {formatDate(item.borrowDate)}</span>
                  <span>Hạn trả: {formatDate(item.dueDate)}</span>
                  {item.returnDate && <span>Ngày trả: {formatDate(item.returnDate)}</span>}
                  <span>Số lần gia hạn: {item.renewalCount}/2</span>
                </div>
              </div>

              {item.status !== 'Returned' && (
                <div className="shrink-0">
                  <Button
                    variant={item.canRenew ? 'tinted' : 'gray'}
                    size="sm"
                    disabled={!item.canRenew}
                    loading={renewMutation.isPending}
                    onClick={() => renewMutation.mutate(item.id)}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    {item.renewalCount >= 2
                      ? 'Hết lượt gia hạn'
                      : item.isOverdue
                        ? 'Quá hạn'
                        : 'Gia hạn +14 ngày'}
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
