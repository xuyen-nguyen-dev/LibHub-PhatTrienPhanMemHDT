import { BookOpen, Calendar, Layers, MapPin, BookmarkPlus, Hash } from 'lucide-react';
import { Sheet } from '@/shared/components/ui/Sheet';
import { Button } from '@/shared/components/ui/Button';
import { Badge } from '@/shared/components/ui/Badge';
import { StatusBadge } from '@/shared/components/common/StatusBadge';
import { InsetGroup, InsetRow } from '@/shared/components/ui/Card';
import { useBookDetail } from '@/features/books/hooks/useBooks';
import { useCreateReservation } from '@/features/reservations/reservationModule';
import { useAuthStore } from '@/shared/stores/useAuthStore';
import { PERMISSIONS } from '@/shared/constants/permissions';
import { Skeleton } from '@/shared/components/ui/Controls';

export function BookDetailSheet({
  bookId,
  onClose,
}: {
  bookId: string | null;
  onClose: () => void;
}) {
  const { data: book, isLoading } = useBookDetail(bookId);
  const createReservation = useCreateReservation();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canReserveRole = hasPermission(PERMISSIONS.RESERVATIONS_CREATE);

  return (
    <Sheet
      open={Boolean(bookId)}
      onClose={onClose}
      mode="drawer"
      maxWidthClass="max-w-xl"
      title={book?.title ?? 'Chi tiết đầu sách'}
      subtitle={book ? `${book.authorName} • ISBN ${book.isbn}` : undefined}
      footer={
        book && canReserveRole && book.canReserve ? (
          <Button
            variant="filled"
            loading={createReservation.isPending}
            onClick={() => createReservation.mutate(book.id)}
          >
            <BookmarkPlus className="h-4 w-4" />
            Đặt trước vào hàng chờ (QT08)
          </Button>
        ) : undefined
      }
    >
      {isLoading || !book ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      ) : (
        <div className="space-y-5">
          {/* Header summary */}
          <div className="flex gap-4">
            <div className="h-32 w-24 rounded-2xl bg-gradient-to-br from-[#0A84FF]/15 to-[#5856D6]/20 border border-[var(--sys-separator)] flex items-center justify-center shrink-0 overflow-hidden">
              {book.coverUrl ? (
                <img
                  src={book.coverUrl}
                  alt={book.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <BookOpen className="h-8 w-8 text-[var(--sys-blue)]" />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone="indigo">{book.categoryName}</Badge>
                <Badge tone={book.isAvailable ? 'green' : 'orange'}>
                  {book.availableCopies}/{book.totalCopies} bản sẵn sàng
                </Badge>
              </div>
              <p className="text-[13.5px] text-[var(--sys-label-secondary)] leading-relaxed">
                {book.description || 'Tài liệu học thuật lưu hành tại thư viện trung tâm.'}
              </p>
            </div>
          </div>

          <InsetGroup title="Thông tin thư mục">
            <InsetRow
              icon={<Hash className="h-4 w-4 text-[var(--sys-blue)]" />}
              label="Mã ISBN"
              trailing={<span className="text-[13px] font-mono tabular-nums">{book.isbn}</span>}
            />
            <InsetRow
              icon={<Layers className="h-4 w-4 text-[var(--sys-indigo)]" />}
              label="Nhà xuất bản"
              trailing={<span className="text-[13px] text-[var(--sys-label-secondary)]">{book.publisher}</span>}
            />
            <InsetRow
              icon={<Calendar className="h-4 w-4 text-[var(--sys-teal)]" />}
              label="Năm xuất bản"
              trailing={<span className="text-[13px] tabular-nums">{book.publishYear}</span>}
            />
            <InsetRow
              label="Giá bìa (căn cứ QT04, QT07)"
              trailing={
                <span className="text-[13.5px] font-semibold tabular-nums">
                  {book.formattedPrice}
                </span>
              }
            />
          </InsetGroup>

          <InsetGroup
            title={`Bản sao vật lý (${book.copies.length})`}
            footer="Chỉ các bản sao có trạng thái Sẵn sàng mới được phép mượn tại quầy (QT06)."
          >
            {book.copies.length === 0 ? (
              <div className="px-4 py-6 text-center text-[13px] text-[var(--sys-label-tertiary)]">
                Chưa có bản sao nào được nhập kho.
              </div>
            ) : (
              book.copies.map((copy) => (
                <InsetRow
                  key={copy.id}
                  icon={<MapPin className="h-4 w-4 text-[var(--sys-label-tertiary)]" />}
                  label={<span className="font-mono text-[13px]">{copy.copyCode}</span>}
                  description={`Vị trí: ${copy.shelfLocation}`}
                  trailing={<StatusBadge status={copy.status} />}
                />
              ))
            )}
          </InsetGroup>
        </div>
      )}
    </Sheet>
  );
}
