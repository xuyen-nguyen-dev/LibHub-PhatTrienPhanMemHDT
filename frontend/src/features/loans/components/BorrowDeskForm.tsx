import * as React from 'react';
import { QrCode, Plus, X, BookCheck, CreditCard } from 'lucide-react';
import { Input } from '@/shared/components/ui/Input';
import { Button } from '@/shared/components/ui/Button';
import { Badge } from '@/shared/components/ui/Badge';
import { QrScannerModal } from '@/shared/components/common/QrScannerModal';
import { useCreateLoanMutation } from '@/features/loans/hooks/useLoans';
import { createLoanFormSchema } from '@/features/loans/schemas/loanSchema';
import { toast } from '@/shared/components/ui/Toast';
import type { LoanModel } from '@/features/loans/mappers/loanMapper';

export function BorrowDeskForm() {
  const [qrPayload, setQrPayload] = React.useState('');
  const [cardNumber, setCardNumber] = React.useState('');
  const [copyInput, setCopyInput] = React.useState('');
  const [copyCodes, setCopyCodes] = React.useState<string[]>([]);
  const [note, setNote] = React.useState('');
  const [scannerMode, setScannerMode] = React.useState<'qr' | 'copy' | null>(null);
  const [lastCreatedLoan, setLastCreatedLoan] = React.useState<LoanModel | null>(null);

  const createLoan = useCreateLoanMutation();

  const addCopyCode = (raw: string) => {
    const code = raw.trim().toUpperCase();
    if (!code) return;
    if (copyCodes.includes(code)) {
      toast.info('Mã bản sao đã có trong danh sách');
      return;
    }
    if (copyCodes.length >= 5) {
      toast.error('Giới hạn QT01', 'Mỗi bạn đọc chỉ được mượn tối đa 5 cuốn sách.');
      return;
    }
    setCopyCodes((prev) => [...prev, code]);
    setCopyInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createLoanFormSchema.safeParse({
      qrPayload: qrPayload.trim() || undefined,
      cardNumber: cardNumber.trim() || undefined,
      copyCodes,
      note: note.trim() || undefined,
    });

    if (!parsed.success) {
      toast.error('Dữ liệu chưa hợp lệ', parsed.error.issues[0]?.message);
      return;
    }

    const loan = await createLoan.mutateAsync(parsed.data);
    setLastCreatedLoan(loan);
    setQrPayload('');
    setCardNumber('');
    setCopyCodes([]);
    setNote('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form onSubmit={handleSubmit} className="lg:col-span-7 swift-card p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-semibold">Lập Phiếu Mượn Mới (UC-01)</h2>
            <p className="text-[13px] text-[var(--sys-label-secondary)]">
              Hệ thống tự động xác thực QR động (QT09), hiệu lực thẻ (QT02), nợ phạt (QT05) và giới
              hạn 5 cuốn (QT01).
            </p>
          </div>
        </div>

        {/* Step 1: Reader identification */}
        <div className="rounded-2xl bg-[var(--sys-fill-tertiary)] border border-[var(--sys-separator)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold">1. Định danh Thẻ Bạn đọc</span>
            <Button
              type="button"
              variant="tinted"
              size="sm"
              onClick={() => setScannerMode('qr')}
            >
              <QrCode className="h-4 w-4" />
              Quét thẻ QR động
            </Button>
          </div>

          <Input
            label="QR Payload (ưu tiên xác thực HMAC 60s)"
            leftIcon={<QrCode className="h-4 w-4" />}
            placeholder="Dán hoặc quét chuỗi LIB20260001.179..."
            value={qrPayload}
            onChange={(e) => setQrPayload(e.target.value)}
          />

          <Input
            label="Hoặc nhập Số thẻ thư viện (khi quầy nhập tay)"
            leftIcon={<CreditCard className="h-4 w-4" />}
            placeholder="VD: LIB20260001"
            value={cardNumber}
            onChange={(e) => setCardNumber(e.target.value)}
          />
        </div>

        {/* Step 2: Book copies */}
        <div className="rounded-2xl bg-[var(--sys-fill-tertiary)] border border-[var(--sys-separator)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold">
              2. Quét mã Bản sao Sách ({copyCodes.length}/5)
            </span>
            <Button
              type="button"
              variant="gray"
              size="sm"
              onClick={() => setScannerMode('copy')}
            >
              <QrCode className="h-4 w-4" />
              Quét mã sách
            </Button>
          </div>

          <div className="flex gap-2">
            <Input
              placeholder="Nhập CopyCode (VD: BK001-C01) rồi nhấn Thêm..."
              value={copyInput}
              onChange={(e) => setCopyInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCopyCode(copyInput);
                }
              }}
            />
            <Button
              type="button"
              variant="tinted"
              onClick={() => addCopyCode(copyInput)}
              disabled={!copyInput.trim()}
            >
              <Plus className="h-4 w-4" />
              Thêm
            </Button>
          </div>

          {copyCodes.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {copyCodes.map((code) => (
                <span
                  key={code}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sys-blue)]/12 text-[var(--sys-blue)] px-3 py-1 text-[12.5px] font-mono font-semibold"
                >
                  {code}
                  <button
                    type="button"
                    onClick={() => setCopyCodes((prev) => prev.filter((c) => c !== code))}
                    className="hover:text-[var(--sys-red)] cursor-pointer"
                    aria-label={`Bỏ ${code}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <Input
          label="Ghi chú phiếu mượn (tùy chọn)"
          placeholder="Ghi chú tình trạng bàn giao..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        <Button
          type="submit"
          variant="filled"
          size="lg"
          className="w-full"
          loading={createLoan.isPending}
        >
          <BookCheck className="h-4.5 w-4.5" />
          Xác nhận Lập phiếu Mượn
        </Button>
      </form>

      {/* Right Summary / Receipt */}
      <div className="lg:col-span-5 space-y-4">
        <div className="swift-card p-5 space-y-3">
          <h3 className="text-[15px] font-semibold">Kiểm tra Quy tắc Tự động</h3>
          <ul className="space-y-2 text-[13px] text-[var(--sys-label-secondary)]">
            <li className="flex items-center justify-between">
              <span>QT01 — Giới hạn sách đang giữ</span>
              <Badge tone="blue">&le; 5 cuốn</Badge>
            </li>
            <li className="flex items-center justify-between">
              <span>QT02 — Hiệu lực thẻ thư viện</span>
              <Badge tone="green">Active</Badge>
            </li>
            <li className="flex items-center justify-between">
              <span>QT05 — Kiểm tra công nợ phạt</span>
              <Badge tone="orange">0đ Unpaid</Badge>
            </li>
            <li className="flex items-center justify-between">
              <span>QT06 — Trạng thái bản sao</span>
              <Badge tone="green">Available</Badge>
            </li>
            <li className="flex items-center justify-between">
              <span>QT09 — Bảo mật QR động</span>
              <Badge tone="indigo">60s + Nonce</Badge>
            </li>
          </ul>
        </div>

        {lastCreatedLoan && (
          <div className="swift-card p-5 space-y-3 border-[var(--sys-green)]/40">
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-semibold text-[var(--sys-green)]">
                Phiếu mượn vừa lập thành công
              </span>
              <Badge tone="green">201 Created</Badge>
            </div>
            <div className="text-[13px] space-y-1">
              <div>
                Bạn đọc: <strong>{lastCreatedLoan.readerName}</strong> ({lastCreatedLoan.cardNumber})
              </div>
              <div className="text-[var(--sys-label-secondary)]">
                Số sách mượn: {lastCreatedLoan.items.length} cuốn
              </div>
            </div>
            <div className="divide-y divide-[var(--sys-separator)] text-[12.5px]">
              {lastCreatedLoan.items.map((item) => (
                <div key={item.id} className="py-1.5 flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{item.bookTitle}</span>
                  <span className="font-mono text-[var(--sys-label-tertiary)] shrink-0">
                    {item.copyCode}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <QrScannerModal
        open={scannerMode !== null}
        onClose={() => setScannerMode(null)}
        title={scannerMode === 'qr' ? 'Quét Thẻ QR Động Bạn đọc' : 'Quét Mã Bản sao Sách'}
        onScanSuccess={(text) => {
          if (scannerMode === 'qr') {
            setQrPayload(text);
          } else {
            addCopyCode(text);
          }
        }}
      />
    </div>
  );
}
