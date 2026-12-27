import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/shared/components/ui/Button';
import { parseApiError } from '@/shared/utils/handleApiError';

export function ErrorFallback({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: () => void;
}) {
  const parsed = parseApiError(error);
  return (
    <div className="swift-card p-6 flex flex-col items-center text-center gap-3">
      <div className="h-11 w-11 rounded-2xl bg-[var(--sys-red)]/12 text-[var(--sys-red)] flex items-center justify-center">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className="text-[15px] font-semibold text-[var(--sys-label)]">
          Không thể tải dữ liệu
        </h3>
        <p className="text-[13px] text-[var(--sys-label-secondary)]">{parsed.message}</p>
      </div>
      {onRetry && (
        <Button variant="tinted" size="sm" onClick={onRetry}>
          <RotateCcw className="h-3.5 w-3.5" />
          Thử lại
        </Button>
      )}
    </div>
  );
}
