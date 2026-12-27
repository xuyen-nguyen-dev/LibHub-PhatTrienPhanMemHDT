import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';

const STATUS_CONFIG: Record<string, { label: string; tone: BadgeTone }> = {
  // BookCopyStatus
  Available: { label: 'Sẵn sàng', tone: 'green' },
  Borrowed: { label: 'Đang mượn', tone: 'blue' },
  Reserved: { label: 'Đang giữ (48h)', tone: 'indigo' },
  Damaged: { label: 'Hư hỏng', tone: 'orange' },
  Lost: { label: 'Mất sách', tone: 'red' },

  // CardStatus
  Active: { label: 'Đang hoạt động', tone: 'green' },
  Locked: { label: 'Đã khóa', tone: 'red' },
  Expired: { label: 'Hết hạn', tone: 'orange' },

  // LoanItemStatus
  Overdue: { label: 'Quá hạn', tone: 'red' },
  Returned: { label: 'Đã trả', tone: 'gray' },

  // ReservationStatus
  Pending: { label: 'Đang xếp hàng', tone: 'orange' },
  ReadyForPickup: { label: 'Sẵn sàng nhận', tone: 'indigo' },
  Fulfilled: { label: 'Đã nhận sách', tone: 'green' },
  Cancelled: { label: 'Đã hủy', tone: 'gray' },

  // FineStatus
  Unpaid: { label: 'Chưa thanh toán', tone: 'red' },
  Paid: { label: 'Đã thu', tone: 'green' },

  // FineReason
  Damage: { label: 'Hư hỏng sách', tone: 'orange' },
  Normal: { label: 'Bình thường', tone: 'green' },
};

export function StatusBadge({
  status,
  dot = true,
  className,
}: {
  status: string;
  dot?: boolean;
  className?: string;
}) {
  const cfg = STATUS_CONFIG[status] ?? { label: status, tone: 'gray' as BadgeTone };
  return (
    <Badge tone={cfg.tone} dot={dot} className={className}>
      {cfg.label}
    </Badge>
  );
}
