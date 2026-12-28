import { z } from 'zod';

export const authorDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable().optional(),
});

export const categoryDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable().optional(),
});

export const bookCopyDtoSchema = z.object({
  id: z.string(),
  bookId: z.string(),
  copyCode: z.string(),
  shelfLocation: z.string(),
  status: z.enum(['Available', 'Borrowed', 'Reserved', 'Lost', 'Damaged']),
});

export const bookSummaryDtoSchema = z.object({
  id: z.string(),
  isbn: z.string(),
  title: z.string(),
  authorId: z.string(),
  authorName: z.string(),
  categoryId: z.string(),
  categoryName: z.string(),
  publisher: z.string(),
  publishYear: z.number(),
  price: z.number(),
  coverUrl: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  totalCopies: z.number(),
  availableCopies: z.number(),
  copies: z.array(bookCopyDtoSchema).optional(),
});

export const paginatedBooksSchema = z.object({
  items: z.array(bookSummaryDtoSchema),
  page: z.number(),
  pageSize: z.number(),
  totalCount: z.number(),
});

export const createBookFormSchema = z.object({
  isbn: z.string().min(6, 'ISBN tối thiểu 6 ký tự').max(20, 'ISBN tối đa 20 ký tự'),
  title: z.string().min(2, 'Tên sách tối thiểu 2 ký tự').max(255),
  authorId: z.string().min(1, 'Vui lòng chọn tác giả'),
  categoryId: z.string().min(1, 'Vui lòng chọn thể loại'),
  publisher: z.string().min(2, 'Nhập nhà xuất bản'),
  publishYear: z.coerce
    .number()
    .int()
    .min(1900, 'Năm xuất bản >= 1900')
    .max(new Date().getFullYear() + 1, 'Năm xuất bản không hợp lệ'),
  price: z.coerce.number().min(0, 'Giá bìa phải >= 0'),
  coverUrl: z.string().optional(),
  description: z.string().optional(),
});

export const createBookCopyFormSchema = z.object({
  copyCode: z.string().min(3, 'Mã bản sao tối thiểu 3 ký tự').max(30),
  shelfLocation: z.string().min(2, 'Vị trí kệ không được để trống').max(50),
});

export type CreateBookFormValues = z.infer<typeof createBookFormSchema>;
export type CreateBookCopyFormValues = z.infer<typeof createBookCopyFormSchema>;
