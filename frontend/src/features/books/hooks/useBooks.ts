import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bookApi, type SearchBooksParams } from '@/features/books/api/bookApi';
import { queryKeys } from '@/shared/api/queryKeys';
import { toast } from '@/shared/components/ui/Toast';
import { parseApiError } from '@/shared/utils/handleApiError';
import type { CreateBookCopyFormValues, CreateBookFormValues } from '@/features/books/schemas/bookSchema';
import type { BookCopyDto } from '@/features/books/dtos/bookDto';

export function useBooks(params: SearchBooksParams) {
  return useQuery({
    queryKey: queryKeys.books.list(params as Record<string, unknown>),
    queryFn: () => bookApi.getBooks(params),
  });
}

export function useInfiniteBooks(params: Omit<SearchBooksParams, 'page'>) {
  return useInfiniteQuery({
    queryKey: queryKeys.books.list({ ...params, infinite: true } as Record<string, unknown>),
    queryFn: ({ pageParam }) => bookApi.getBooks({ ...params, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page * lastPage.pageSize < lastPage.totalCount
        ? lastPage.page + 1
        : undefined,
  });
}

export function useBookDetail(bookId?: string | null) {
  return useQuery({
    queryKey: queryKeys.books.detail(bookId ?? ''),
    queryFn: () => bookApi.getBookDetail(bookId!),
    enabled: Boolean(bookId),
  });
}

export function useAuthors() {
  return useQuery({
    queryKey: queryKeys.books.authors,
    queryFn: bookApi.getAuthors,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: queryKeys.books.categories,
    queryFn: bookApi.getCategories,
  });
}

export function useCreateBook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: bookApi.createBook,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.books.all });
      toast.success('Đã thêm đầu sách mới');
    },
    onError: (err) => toast.error('Không thể thêm sách', parseApiError(err).message),
  });
}

export function useUpdateBook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: CreateBookFormValues }) =>
      bookApi.updateBook(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.books.all });
      toast.success('Đã cập nhật thông tin sách');
    },
    onError: (err) => toast.error('Không thể cập nhật sách', parseApiError(err).message),
  });
}

export function useDeleteBook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: bookApi.deleteBook,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.books.all });
      toast.success('Đã xóa đầu sách khỏi danh mục');
    },
    onError: (err) => toast.error('Vi phạm quy tắc QT10', parseApiError(err).message),
  });
}

export function useAddBookCopy(bookId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateBookCopyFormValues) => bookApi.addBookCopy(bookId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.books.all });
      toast.success('Đã thêm bản sao vật lý mới');
    },
    onError: (err) => toast.error('Không thể thêm bản sao', parseApiError(err).message),
  });
}

export function useUpdateBookCopyStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      copyId,
      status,
      shelfLocation,
    }: {
      copyId: string;
      status: BookCopyDto['status'];
      shelfLocation?: string;
    }) => bookApi.updateBookCopyStatus(copyId, { status, shelfLocation }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.books.all });
      toast.success('Đã cập nhật trạng thái bản sao');
    },
    onError: (err) => toast.error('Cập nhật thất bại', parseApiError(err).message),
  });
}

export function useAuthorCategoryMutations() {
  const qc = useQueryClient();
  const createAuthor = useMutation({
    mutationFn: bookApi.createAuthor,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.books.authors });
      toast.success('Đã thêm tác giả');
    },
    onError: (err) => toast.error('Lỗi thêm tác giả', parseApiError(err).message),
  });

  const deleteAuthor = useMutation({
    mutationFn: bookApi.deleteAuthor,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.books.authors });
      toast.success('Đã xóa tác giả');
    },
    onError: (err) => toast.error('Không thể xóa tác giả', parseApiError(err).message),
  });

  const createCategory = useMutation({
    mutationFn: bookApi.createCategory,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.books.categories });
      toast.success('Đã thêm thể loại');
    },
    onError: (err) => toast.error('Lỗi thêm thể loại', parseApiError(err).message),
  });

  const deleteCategory = useMutation({
    mutationFn: bookApi.deleteCategory,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.books.categories });
      toast.success('Đã xóa thể loại');
    },
    onError: (err) => toast.error('Không thể xóa thể loại', parseApiError(err).message),
  });

  return { createAuthor, deleteAuthor, createCategory, deleteCategory };
}
