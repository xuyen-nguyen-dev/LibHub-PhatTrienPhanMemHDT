import { z } from 'zod';
import { axiosClient } from '@/shared/api/axiosClient';
import type { AuthorDto, BookCopyDto, CategoryDto } from '@/features/books/dtos/bookDto';
import {
  authorDtoSchema,
  bookCopyDtoSchema,
  bookSummaryDtoSchema,
  categoryDtoSchema,
  paginatedBooksSchema,
  type CreateBookCopyFormValues,
  type CreateBookFormValues,
} from '@/features/books/schemas/bookSchema';
import { mapBookDtoToModel, mapPaginatedBooks } from '@/features/books/mappers/bookMapper';
import type { BookModel, PaginatedBooksModel } from '@/features/books/models/bookModel';

export interface SearchBooksParams {
  search?: string;
  categoryId?: string;
  authorId?: string;
  availability?: 'all' | 'available' | 'unavailable';
  page?: number;
  pageSize?: number;
  sortBy?: 'title' | 'publishYear' | 'availableCopies';
}

export const bookApi = {
  async getBooks(params: SearchBooksParams): Promise<PaginatedBooksModel> {
    const res = await axiosClient.get('/books', { params });
    const parsed = paginatedBooksSchema.parse(res.data);
    return mapPaginatedBooks(parsed);
  },

  async getBookDetail(bookId: string): Promise<BookModel> {
    const res = await axiosClient.get(`/books/${bookId}`);
    const parsed = bookSummaryDtoSchema.parse(res.data);
    return mapBookDtoToModel(parsed);
  },

  async createBook(payload: CreateBookFormValues): Promise<BookModel> {
    const res = await axiosClient.post('/books', payload);
    return mapBookDtoToModel(bookSummaryDtoSchema.parse(res.data));
  },

  async updateBook(bookId: string, payload: CreateBookFormValues): Promise<BookModel> {
    const res = await axiosClient.put(`/books/${bookId}`, payload);
    return mapBookDtoToModel(bookSummaryDtoSchema.parse(res.data));
  },

  async deleteBook(bookId: string): Promise<void> {
    await axiosClient.delete(`/books/${bookId}`);
  },

  async addBookCopy(bookId: string, payload: CreateBookCopyFormValues): Promise<BookCopyDto> {
    const res = await axiosClient.post(`/books/${bookId}/copies`, payload);
    return bookCopyDtoSchema.parse(res.data);
  },

  async updateBookCopyStatus(
    copyId: string,
    payload: { status: BookCopyDto['status']; shelfLocation?: string }
  ): Promise<BookCopyDto> {
    const res = await axiosClient.patch(`/book-copies/${copyId}`, payload);
    return bookCopyDtoSchema.parse(res.data);
  },

  async getAuthors(): Promise<AuthorDto[]> {
    const res = await axiosClient.get('/authors');
    return z.array(authorDtoSchema).parse(res.data);
  },

  async createAuthor(payload: { name: string; description?: string }): Promise<AuthorDto> {
    const res = await axiosClient.post('/authors', payload);
    return authorDtoSchema.parse(res.data);
  },

  async deleteAuthor(id: string): Promise<void> {
    await axiosClient.delete(`/authors/${id}`);
  },

  async getCategories(): Promise<CategoryDto[]> {
    const res = await axiosClient.get('/categories');
    return z.array(categoryDtoSchema).parse(res.data);
  },

  async createCategory(payload: { name: string; description?: string }): Promise<CategoryDto> {
    const res = await axiosClient.post('/categories', payload);
    return categoryDtoSchema.parse(res.data);
  },

  async deleteCategory(id: string): Promise<void> {
    await axiosClient.delete(`/categories/${id}`);
  },
};
