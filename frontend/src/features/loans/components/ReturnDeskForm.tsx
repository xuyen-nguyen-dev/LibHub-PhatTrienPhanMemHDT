import * as React from 'react';
import { QrCode, RotateCcw, AlertTriangle, Clock } from 'lucide-react';
import { Input } from '@/shared/components/ui/Input';
import { Button } from '@/shared/components/ui/Button';
import { SegmentedControl } from '@/shared/components/ui/SegmentedControl';
import { QrScannerModal } from '@/shared/components/common/QrScannerModal';
import { useReturnBookMutation } from '@/features/loans/hooks/useLoans';
import type { ReturnResultDto } from '@/features/loans/schemas/loanSchema';
import { formatCurrency } from '@/shared/utils/formatCurrency';
import { formatDateTime } from '@/shared/utils/formatDate';
import { StatusBadge } from '@/shared/components/common/StatusBadge';

export function ReturnDeskForm() {
  const [copyCode, setCopyCode] = React.useState('');
  const [condition, setCondition] = React.useState<'Normal' | 'Damaged' | 'Lost'>('Normal');
  const [scannerOpen, setScannerOpen] = React.useState(false);
  const [lastResult, setLastResult] = React.useState<ReturnResultDto | null>(null);

  const returnBook = useReturnBookMutation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!copyCode.trim()) return;
    const res = await returnBook.mutateAsync({
      copyCode: copyCode.trim().toUpperCase(),
      condition,
    });
    setLastResult(res);
    setCopyCode('');
    setCondition('Normal');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form onSubmit={handleSubmit} className="lg:col-span-7 swift-card p-6 space-y-5">
        <div>
          <h2 className="text-[18px] font-semibold">Nhận Trả Sách & Tính Phạt (UC-02)</h2>
          <p className="text-[13px] text-[var(--sys-label-secondary)]">
            Tự động tính phạt trả trễ (QT04), phạt hư hỏng/mất (QT07), điều phối hàng chờ đặt
            trước 48h (QT08) và chặn trả trùng (QT11).
          </p>
        </div>

        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Input
              label="Mã bản sao sách (CopyCode)"
              placeholder="VD: BK001-C01"
              value={copyCode}
              onChange={(e) => setCopyCode(e.target.value)}
            />
          </div>
          <Button
            type="button"
            variant="tinted"
            className="h-10"
            onClick={() => setScannerOpen(true)}
          >
            <QrCode className="h-4 w-4" />
            Quét mã
          </Button>
        </div>

        <div className="space-y-2">
          <label className="block text-[13px] font-medium text-[var(--sys-label-secondary)]">
            Tình trạng vật lý khi nhận lại
          </label>
          <SegmentedControl
            value={condition}
            onChange={setCondition}
            options={[
              { value: 'Normal', label: 'Bình thường' },
              { value: 'Damaged', label: 'Hư hỏng (QT07)' },
              { value: 'Lost', label: 'Báo mất (QT07)' },
            ]}
          />
        </div>

        <Button
          type="submit"
          variant="filled"
          size="lg"
          className="w-full"
          loading={returnBook.isPending}
          disabled={!copyCode.trim()}
        >
          <RotateCcw className="h-4.5 w-4.5" />
          Xác nhận Trả sách
        </Button>
      </form>

      <div className="lg:col-span-5 space-y-4">
        {lastResult ? (
          <div className="swift-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-semibold">Kết quả Xử lý Trả sách</h3>
              <StatusBadge status={lastResult.loanItem.status} />
            </div>

            <div className="text-[13.5px] space-y-1">
              <div className="font-semibold">{lastResult.loanItem.bookTitle}</div>
              <div className="font-mono text-[12.5px] text-[var(--sys-label-secondary)]">
                CopyCode: {lastResult.loanItem.copyCode}
              </div>
              <div className="text-[12.5px] text-[var(--sys-label-tertiary)]">
                Thời gian trả: {formatDateTime(lastResult.loanItem.returnDate)}
              </div>
            </div>

            {lastResult.generatedFine && (
              <div className="rounded-2xl bg-[var(--sys-red)]/10 border border-[var(--sys-red)]/25 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-[var(--sys-red)] font-semibold text-[13.5px]">
                  <AlertTriangle className="h-4 w-4" />
                  Phát sinh Khoản phạt mới
                </div>
                <div className="text-[20px] font-bold tabular-nums text-[var(--sys-red)]">
                  {formatCurrency(lastResult.generatedFine.amount)}
                </div>
                <div className="text-[12.5px] text-[var(--sys-label-secondary)]">
                  Lý do: <StatusBadge status={lastResult.generatedFine.reason} /> — Thu tại mục
                  Thu tiền phạt.
                </div>
              </div>
            )}

            {lastResult.assignedReservation && (
              <div className="rounded-2xl bg-[#5856D6]/10 border border-[#5856D6]/25 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-[var(--sys-indigo)] font-semibold text-[13.5px]">
                  <Clock className="h-4 w-4" />
                  Đã gán cho Hàng chờ Đặt trước (QT08)
                </div>
                <div className="text-[13px]">
                  Giữ cho: <strong>{lastResult.assignedReservation.readerName}</strong> (
                  {lastResult.assignedReservation.cardNumber})
                </div>
                <div className="text-[12px] text-[var(--sys-label-secondary)]">
                  Hạn giữ sách 48h đến: {formatDateTime(lastResult.assignedReservation.holdExpiresAt)}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="swift-card p-5 text-[13px] text-[var(--sys-label-secondary)] space-y-2">
            <div className="font-semibold text-[var(--sys-label)]">Lưu ý tại Quầy Trả sách</div>
            <p>
              Khi chọn <strong>Hư hỏng</strong> hoặc <strong>Mất</strong>, hệ thống tính phạt dựa
              trên Giá bìa nhân Hệ số cấu hình của Admin (QT07).
            </p>
            <p>
              Nếu trả <strong>Bình thường</strong> và đầu sách đang có bạn đọc xếp hàng đặt trước,
              bản sao tự động chuyển sang trạng thái <strong>Reserved</strong> trong 48 giờ.
            </p>
          </div>
        )}
      </div>

      <QrScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        title="Quét Mã Bản sao Trả sách"
        onScanSuccess={(text) => setCopyCode(text)}
      />
    </div>
  );
}
