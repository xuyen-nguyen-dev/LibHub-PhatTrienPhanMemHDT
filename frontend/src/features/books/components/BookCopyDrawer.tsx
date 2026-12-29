import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, MapPin } from 'lucide-react';
import { Sheet } from '@/shared/components/ui/Sheet';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { Button } from '@/shared/components/ui/Button';
import { InsetGroup, InsetRow } from '@/shared/components/ui/Card';
import { StatusBadge } from '@/shared/components/common/StatusBadge';
import {
  createBookCopyFormSchema,
  type CreateBookCopyFormValues,
} from '@/features/books/schemas/bookSchema';
import {
  useAddBookCopy,
  useBookDetail,
  useUpdateBookCopyStatus,
} from '@/features/books/hooks/useBooks';
import type { BookCopyDto } from '@/features/books/dtos/bookDto';

export function BookCopyDrawer({
  bookId,
  onClose,
}: {
  bookId: string | null;
  onClose: () => void;
}) {
  const { data: book } = useBookDetail(bookId);
  const addCopy = useAddBookCopy(bookId ?? '');
  const updateStatus = useUpdateBookCopyStatus();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateBookCopyFormValues>({
    resolver: zodResolver(createBookCopyFormSchema),
    defaultValues: { copyCode: '', shelfLocation: '' },
  });

  const onSubmit = async (values: CreateBookCopyFormValues) => {
    if (!bookId) return;
    await addCopy.mutateAsync(values);
    reset();
  };

  return (
    <Sheet
      open={Boolean(bookId)}
      onClose={onClose}
      mode="drawer"
      maxWidthClass="max-w-lg"
      title="Quản lý Bản sao Vật lý"
      subtitle={book ? `${book.title} (${book.availableCopies}/${book.totalCopies} sẵn sàng)` : ''}
    >
      <div className="space-y-6">
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="rounded-2xl bg-[var(--sys-fill-tertiary)] border border-[var(--sys-separator)] p-4 space-y-3"
        >
          <div className="text-[13px] font-semibold text-[var(--sys-label)]">
            Nhập thêm bản sao mới vào kho
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Mã vạch / CopyCode"
              placeholder="VD: BK001-C04"
              error={errors.copyCode?.message}
              {...register('copyCode')}
            />
            <Input
              label="Vị trí kệ"
              placeholder="VD: Kệ A2 - Tầng 1"
              error={errors.shelfLocation?.message}
              {...register('shelfLocation')}
            />
          </div>
          <Button type="submit" size="sm" loading={addCopy.isPending}>
            <Plus className="h-4 w-4" />
            Thêm bản sao
          </Button>
        </form>

        <InsetGroup title={`Danh sách bản sao (${book?.copies.length ?? 0})`}>
          {!book || book.copies.length === 0 ? (
            <div className="px-4 py-8 text-center text-[13px] text-[var(--sys-label-tertiary)]">
              Chưa có bản sao nào.
            </div>
          ) : (
            book.copies.map((copy) => (
              <InsetRow
                key={copy.id}
                icon={<MapPin className="h-4 w-4 text-[var(--sys-blue)]" />}
                label={<span className="font-mono text-[13.5px]">{copy.copyCode}</span>}
                description={copy.shelfLocation}
                trailing={
                  <div className="flex items-center gap-2">
                    <StatusBadge status={copy.status} />
                    {copy.status !== 'Borrowed' && copy.status !== 'Reserved' && (
                      <Select
                        aria-label={`Đổi trạng thái ${copy.copyCode}`}
                        className="h-8 w-32 text-[12px]"
                        value={copy.status}
                        onChange={(e) =>
                          updateStatus.mutate({
                            copyId: copy.id,
                            status: e.target.value as BookCopyDto['status'],
                          })
                        }
                      >
                        <option value="Available">Sẵn sàng</option>
                        <option value="Damaged">Hư hỏng</option>
                        <option value="Lost">Mất sách</option>
                      </Select>
                    )}
                  </div>
                }
              />
            ))
          )}
        </InsetGroup>
      </div>
    </Sheet>
  );
}
