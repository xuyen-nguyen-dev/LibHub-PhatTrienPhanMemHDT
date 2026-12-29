import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Sheet } from '@/shared/components/ui/Sheet';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { Button } from '@/shared/components/ui/Button';
import {
  createBookFormSchema,
  type CreateBookFormValues,
} from '@/features/books/schemas/bookSchema';
import type { BookModel } from '@/features/books/models/bookModel';
import {
  useAuthors,
  useCategories,
  useCreateBook,
  useUpdateBook,
} from '@/features/books/hooks/useBooks';

export function BookFormDialog({
  open,
  onClose,
  editingBook,
}: {
  open: boolean;
  onClose: () => void;
  editingBook: BookModel | null;
}) {
  const { data: authors = [] } = useAuthors();
  const { data: categories = [] } = useCategories();
  const createBook = useCreateBook();
  const updateBook = useUpdateBook();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateBookFormValues>({
    resolver: zodResolver(createBookFormSchema) as never,
    defaultValues: {
      isbn: '',
      title: '',
      authorId: '',
      categoryId: '',
      publisher: '',
      publishYear: new Date().getFullYear(),
      price: 120000,
      coverUrl: '',
      description: '',
    },
  });

  React.useEffect(() => {
    if (editingBook) {
      reset({
        isbn: editingBook.isbn,
        title: editingBook.title,
        authorId: editingBook.authorId,
        categoryId: editingBook.categoryId,
        publisher: editingBook.publisher,
        publishYear: editingBook.publishYear,
        price: editingBook.price,
        coverUrl: editingBook.coverUrl ?? '',
        description: editingBook.description ?? '',
      });
    } else {
      reset({
        isbn: '',
        title: '',
        authorId: authors[0]?.id ?? '',
        categoryId: categories[0]?.id ?? '',
        publisher: '',
        publishYear: new Date().getFullYear(),
        price: 120000,
        coverUrl: '',
        description: '',
      });
    }
  }, [editingBook, open, authors, categories, reset]);

  const onSubmit = async (values: CreateBookFormValues) => {
    if (editingBook) {
      await updateBook.mutateAsync({ id: editingBook.id, data: values });
    } else {
      await createBook.mutateAsync(values);
    }
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={editingBook ? 'Cập nhật Đầu sách' : 'Thêm Đầu sách mới'}
      subtitle="Quản lý thông tin thư mục & giá bìa căn cứ tính phạt (QT04, QT07)."
      maxWidthClass="max-w-xl"
      footer={
        <>
          <Button variant="gray" onClick={onClose}>
            Hủy
          </Button>
          <Button
            type="submit"
            form="book-upsert-form"
            loading={createBook.isPending || updateBook.isPending}
          >
            {editingBook ? 'Lưu thay đổi' : 'Tạo đầu sách'}
          </Button>
        </>
      }
    >
      <form id="book-upsert-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Input
            label="Mã ISBN"
            placeholder="978-604-..."
            error={errors.isbn?.message}
            {...register('isbn')}
          />
          <Input
            label="Năm xuất bản"
            type="number"
            error={errors.publishYear?.message}
            {...register('publishYear')}
          />
        </div>

        <Input
          label="Tên đầu sách"
          placeholder="Nhập tên sách đầy đủ"
          error={errors.title?.message}
          {...register('title')}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Select label="Tác giả" error={errors.authorId?.message} {...register('authorId')}>
            <option value="">-- Chọn tác giả --</option>
            {authors.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>

          <Select label="Thể loại" error={errors.categoryId?.message} {...register('categoryId')}>
            <option value="">-- Chọn thể loại --</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Input
            label="Nhà xuất bản"
            placeholder="NXB Giáo dục / O'Reilly..."
            error={errors.publisher?.message}
            {...register('publisher')}
          />
          <Input
            label="Giá bìa (VNĐ)"
            type="number"
            hint="Dùng làm mức trần phạt trễ & đền bù mất sách"
            error={errors.price?.message}
            {...register('price')}
          />
        </div>

        <Input
          label="URL Ảnh bìa (tùy chọn)"
          placeholder="https://..."
          error={errors.coverUrl?.message}
          {...register('coverUrl')}
        />

        <div className="space-y-1.5">
          <label className="block text-[13px] font-medium text-[var(--sys-label-secondary)] px-0.5">
            Mô tả tóm tắt
          </label>
          <textarea
            rows={3}
            placeholder="Mô tả nội dung chính để phục vụ tra cứu và Trợ lý AI gợi ý sách..."
            className="w-full rounded-[11px] bg-[var(--sys-fill-tertiary)] border border-[var(--sys-separator)] px-3.5 py-2.5 text-[14px] text-[var(--sys-label)] placeholder:text-[var(--sys-label-tertiary)] focus:outline-none focus:bg-[var(--sys-bg-secondary)] focus:border-[var(--sys-blue)]"
            {...register('description')}
          />
        </div>
      </form>
    </Sheet>
  );
}
