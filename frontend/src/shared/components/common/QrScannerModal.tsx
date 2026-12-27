import * as React from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, QrCode, AlertCircle } from 'lucide-react';
import { Sheet } from '@/shared/components/ui/Sheet';
import { Input } from '@/shared/components/ui/Input';
import { Button } from '@/shared/components/ui/Button';

interface QrScannerModalProps {
  open: boolean;
  onClose: () => void;
  onScanSuccess: (decodedText: string) => void;
  title?: string;
  subtitle?: string;
  placeholder?: string;
}

export function QrScannerModal({
  open,
  onClose,
  onScanSuccess,
  title = 'Quét mã QR / Mã vạch',
  subtitle = 'Đưa mã QR thẻ bạn đọc hoặc mã vạch sách trước camera, hoặc nhập thủ công.',
  placeholder = 'Dán chuỗi QR Payload (VD: LIB20260001.179...) hoặc mã',
}: QrScannerModalProps) {
  const [manualValue, setManualValue] = React.useState('');
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [cameraActive, setCameraActive] = React.useState(false);
  const scannerRef = React.useRef<Html5Qrcode | null>(null);
  const regionId = React.useId().replace(/:/g, '');

  const stopCamera = React.useCallback(async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // Ignore cleanup errors when modal closes quickly
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = React.useCallback(async () => {
    setCameraError(null);
    try {
      const scanner = new Html5Qrcode(`qr-reader-${regionId}`);
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          onScanSuccess(decodedText);
          void stopCamera();
          onClose();
        },
        () => {}
      );
      setCameraActive(true);
    } catch {
      setCameraError('Không thể truy cập camera trên thiết bị này. Vui lòng nhập hoặc dán mã trực tiếp bên dưới.');
      setCameraActive(false);
    }
  }, [onClose, onScanSuccess, regionId, stopCamera]);

  React.useEffect(() => {
    if (!open) {
      void stopCamera();
      setManualValue('');
      setCameraError(null);
    }
    return () => {
      void stopCamera();
    };
  }, [open, stopCamera]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = manualValue.trim();
    if (!trimmed) return;
    onScanSuccess(trimmed);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={title} subtitle={subtitle} maxWidthClass="max-w-md">
      <div className="space-y-4">
        <div className="rounded-2xl overflow-hidden bg-black/90 border border-[var(--sys-separator)] relative min-h-[210px] flex flex-col items-center justify-center">
          <div id={`qr-reader-${regionId}`} className="w-full" />
          {!cameraActive && (
            <div className="p-6 text-center space-y-3">
              <div className="h-12 w-12 mx-auto rounded-2xl bg-white/10 text-white flex items-center justify-center">
                <Camera className="h-6 w-6" />
              </div>
              <p className="text-[13px] text-white/75 max-w-xs">
                Bật camera để quét trực tiếp thẻ QR động (QT09) hoặc mã vạch bản sao.
              </p>
              <Button variant="filled" size="sm" pill onClick={startCamera}>
                <Camera className="h-4 w-4" />
                Bật Camera Quét QR
              </Button>
            </div>
          )}
        </div>

        {cameraError && (
          <div className="flex items-start gap-2 rounded-xl bg-[var(--sys-orange)]/12 px-3.5 py-2.5 text-[12.5px] text-[var(--sys-orange)]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{cameraError}</span>
          </div>
        )}

        <form onSubmit={handleManualSubmit} className="space-y-3 pt-1">
          <Input
            label="Hoặc nhập / dán mã từ máy quét cầm tay"
            leftIcon={<QrCode className="h-4 w-4" />}
            placeholder={placeholder}
            value={manualValue}
            onChange={(e) => setManualValue(e.target.value)}
            autoFocus
          />
          <div className="flex justify-end gap-2">
            <Button variant="gray" onClick={onClose}>
              Đóng
            </Button>
            <Button type="submit" variant="filled" disabled={!manualValue.trim()}>
              Áp dụng mã
            </Button>
          </div>
        </form>
      </div>
    </Sheet>
  );
}
