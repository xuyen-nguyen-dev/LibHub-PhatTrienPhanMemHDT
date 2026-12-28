import type { BookCopyDto } from '@/features/books/dtos/bookDto';

export interface BookModel {
  id: string;
  isbn: string;
  title: string;
  authorId: string;
  authorName: string;
  categoryId: string;
  categoryName: string;
  publisher: string;
  publishYear: number;
  price: number;
  formattedPrice: string;
  coverUrl?: string | null;
  description?: string | null;
  totalCopies: number;
  availableCopies: number;
  isAvailable: boolean;
  canReserve: boolean;
  copies: BookCopyDto[];
}

export interface PaginatedBooksModel {
  items: BookModel[];
  page: number;
  pageSize: number;
  totalCount: number;
}
