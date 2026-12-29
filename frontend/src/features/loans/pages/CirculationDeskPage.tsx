import * as React from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { SegmentedControl } from '@/shared/components/ui/SegmentedControl';
import { BorrowDeskForm } from '@/features/loans/components/BorrowDeskForm';
import { ReturnDeskForm } from '@/features/loans/components/ReturnDeskForm';
import { useAllLoans, useRenewLoanItemMutation } from '@/features/loans/hooks/useLoans';
import { Input } from '@/shared/components/ui/Input';
import { StatusBadge } from '@/shared/components/common/StatusBadge';
import { Button } from '@/shared/components/ui/Button';
import { formatDate } from '@/shared/utils/formatDate';
import { EmptyState } from '@/shared/components/common/EmptyState';
import { DataTablePagination } from '@/shared/components/common/DataTablePagination';
import { StickyFilterBar } from '@/shared/components/common/StickyFilterBar';
import { usePageHeader } from '@/shared/hooks/usePageHeader';
import { useClientPagination } from '@/shared/hooks/useClientPagination';

export function CirculationDeskPage() {
  const [tab, setTab] = React.useState<'borrow' | 'return' | 'history'>('borrow');
  const [search, setSearch] = React.useState('');
  const [loanStatus, setLoanStatus] = React.useState<'ALL' | 'Borrowed' | 'Overdue' | 'Returned'>(
    'ALL'
  );
  const { data: loans = [], isLoading } = useAllLoans({
    search: search.trim() || undefined,
    status: loanStatus === 'ALL' ? undefined : loanStatus,
  });
  const renewMutation = useRenewLoanItemMutation();
  const {
    page,
    pageSize,
    totalCount,
    pageItems: pagedLoans,
    setPage,
  } = useClientPagination(loans);

  usePageHeader(
    'Quầy Lưu thông Thủ thư',
    'Nghiệp vụ mượn sách, nhận trả sách, tính phạt tự động và gia hạn cho bạn đọc.'
  );

  return (
    <div
      className={
        tab === 'history' ? 'h-[calc(100vh-7.5rem)] flex flex-col gap-3' : 'space-y-3'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'borrow', label: 'Cho mượn' },
            { value: 'return', label: 'Nhận trả' },
            { value: 'history', label: 'Phiếu mượn', count: loans.length },
          ]}
        />
      </div>

      {tab === 'borrow' && <BorrowDeskForm />}
      {tab === 'return' && <ReturnDeskForm />}
      {tab === 'history' && (
        <div className="flex-1 min-h-0 flex flex-col gap-3">
          <StickyFilterBar className="shrink-0 p-2 flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="flex-1">
              <Input
                leftIcon={<Search className="h-4 w-4" />}
                clearable
                placeholder="Tìm theo tên bạn đọc, số thẻ, mã bản sao hoặc tên sách..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <SegmentedControl
              value={loanStatus}
              onChange={(value) => {
                setLoanStatus(value);
                setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'Tất cả' },
                { value: 'Borrowed', label: 'Đang mượn' },
                { value: 'Overdue', label: 'Quá hạn' },
                { value: 'Returned', label: 'Đã trả' },
              ]}
            />
          </StickyFilterBar>

          <div className="swift-card overflow-hidden flex-1 flex flex-col min-h-0">
            <div className="overflow-auto flex-1 min-h-0">
              <table className="table-sticky-head w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--sys-separator)] text-[12px] font-semibold uppercase tracking-wider text-[var(--sys-label-tertiary)] bg-[var(--sys-bg-tertiary)]/60">
                    <th className="px-3.5 py-2.5">Bạn đọc / Thẻ</th>
                    <th className="px-3.5 py-2.5">Ngày mượn</th>
                    <th className="px-3.5 py-2.5">Chi tiết sách mượn &amp; gia hạn</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--sys-separator)] text-[13.5px]">
                  {isLoading ? (
                    <tr>
                      <td colSpan={3} className="px-3.5 py-10 text-center text-[var(--sys-label-tertiary)]">
                        Đang tải danh sách phiếu mượn...
                      </td>
                    </tr>
                  ) : pagedLoans.length === 0 ? (
                    <tr>
                      <td colSpan={3}>
                        <EmptyState title="Chưa có phiếu mượn nào" />
                      </td>
                    </tr>
                  ) : (
                    pagedLoans.map((loan) => (
                      <tr key={loan.id} className="align-top">
                        <td className="px-3.5 py-2.5">
                          <div className="font-semibold">{loan.readerName}</div>
                          <div className="font-mono text-[12px] text-[var(--sys-label-secondary)]">
                            {loan.cardNumber}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 tabular-nums text-[var(--sys-label-secondary)]">
                          {formatDate(loan.borrowDate)}
                        </td>
                        <td className="px-3.5 py-2.5 space-y-1.5">
                          {loan.items.map((item) => (
                            <div
                              key={item.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--sys-fill-tertiary)] px-3 py-1.5"
                            >
                              <div className="min-w-0">
                                <div className="font-medium text-[13px]">{item.bookTitle}</div>
                                <div className="text-[11.5px] text-[var(--sys-label-secondary)] tabular-nums">
                                  <span className="font-mono">{item.copyCode}</span> • Hạn trả:{' '}
                                  {formatDate(item.dueDate)} • Gia hạn: {item.renewalCount}/2
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <StatusBadge status={item.status} />
                                {item.canRenew && (
                                  <Button
                                    size="sm"
                                    variant="tinted"
                                    loading={renewMutation.isPending && renewMutation.variables === item.id}
                                    onClick={() => renewMutation.mutate(item.id)}
                                  >
                                    <RefreshCw className="h-3.5 w-3.5" />
                                    Gia hạn
                                  </Button>
                                )}
                              </div>
                            </div>
                          ))}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {!isLoading && (
              <div className="shrink-0">
                <DataTablePagination
                  page={page}
                  pageSize={pageSize}
                  totalCount={totalCount}
                  onPageChange={setPage}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
