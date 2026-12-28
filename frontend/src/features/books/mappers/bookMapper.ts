import type { BookSummaryDto, PaginatedDto } from '@/features/books/dtos/bookDto';
import type { BookModel, PaginatedBooksModel } from '@/features/books/models/bookModel';
import { formatCurrency } from '@/shared/utils/formatCurrency';

export function mapBookDtoToModel(dto: BookSummaryDto): BookModel {
  return {
    id: dto.id,
    isbn: dto.isbn,
    title: dto.title,
    authorId: dto.authorId,
    authorName: dto.authorName,
    categoryId: dto.categoryId,
    categoryName: dto.categoryName,
    publisher: dto.publisher,
    publishYear: dto.publishYear,
    price: dto.price,
    formattedPrice: formatCurrency(dto.price),
    coverUrl: dto.coverUrl,
    description: dto.description,
    totalCopies: dto.totalCopies,
    availableCopies: dto.availableCopies,
    isAvailable: dto.availableCopies > 0,
    canReserve: dto.totalCopies > 0 && dto.availableCopies === 0,
    copies: dto.copies ?? [],
  };
}

export function mapPaginatedBooks(dto: PaginatedDto<BookSummaryDto>): PaginatedBooksModel {
  return {
    items: dto.items.map(mapBookDtoToModel),
    page: dto.page,
    pageSize: dto.pageSize,
    totalCount: dto.totalCount,
  };
}
