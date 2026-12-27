import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/shared/components/ui/Button';

export function DataTablePagination({
  page,
  pageSize,
  totalCount,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  totalCount: number;
  onPageChange: (nextPage: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const from = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, totalCount);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-[var(--sys-separator)] text-[13px] text-[var(--sys-label-secondary)]">
      <div className="tabular-nums">
        Hiển thị <span className="font-medium text-[var(--sys-label)]">{from}</span>–
        <span className="font-medium text-[var(--sys-label)]">{to}</span> trong{' '}
        <span className="font-medium text-[var(--sys-label)]">{totalCount}</span> bản ghi
      </div>
      <div className="flex items-center gap-1.5">
        <Button
          variant="gray"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Trang trước"
        >
          <ChevronLeft className="h-4 w-4" />
          Trước
        </Button>
        <span className="px-2.5 text-[13px] font-medium tabular-nums text-[var(--sys-label)]">
          {page} / {totalPages}
        </span>
        <Button
          variant="gray"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Trang sau"
        >
          Sau
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
