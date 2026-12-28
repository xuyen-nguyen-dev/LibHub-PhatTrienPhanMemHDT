export interface AuthorDto {
  id: string;
  name: string;
  description?: string | null;
}

export interface CategoryDto {
  id: string;
  name: string;
  description?: string | null;
}

export interface BookCopyDto {
  id: string;
  bookId: string;
  copyCode: string;
  shelfLocation: string;
  status: 'Available' | 'Borrowed' | 'Reserved' | 'Lost' | 'Damaged';
}

export interface BookSummaryDto {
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
  coverUrl?: string | null;
  description?: string | null;
  totalCopies: number;
  availableCopies: number;
  copies?: BookCopyDto[];
}

export interface PaginatedDto<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
}
