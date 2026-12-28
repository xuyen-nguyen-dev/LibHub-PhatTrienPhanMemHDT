import * as React from 'react';
import { Search, BookOpen, BookmarkPlus, Eye, Loader2 } from 'lucide-react';
import { useAuthors, useCategories, useInfiniteBooks } from '@/features/books/hooks/useBooks';
import { useCreateReservation } from '@/features/reservations/reservationModule';
import { useAuthStore } from '@/shared/stores/useAuthStore';
import { usePageHeader } from '@/shared/hooks/usePageHeader';
import { PERMISSIONS } from '@/shared/constants/permissions';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { SegmentedControl } from '@/shared/components/ui/SegmentedControl';
import { EmptyState } from '@/shared/components/common/EmptyState';
import { StickyFilterBar } from '@/shared/components/common/StickyFilterBar';
import { ErrorFallback } from '@/shared/components/common/ErrorFallback';
import { Skeleton } from '@/shared/components/ui/Controls';
import { BookDetailSheet } from '@/features/books/components/BookDetailSheet';

export function BookCatalogPage() {
  const [search, setSearch] = React.useState('');
  const [categoryId, setCategoryId] = React.useState('');
  const [authorId, setAuthorId] = React.useState('');
  const [availability, setAvailability] = React.useState<'all' | 'available' | 'unavailable'>('all');
  const [selectedBookId, setSelectedBookId] = React.useState<string | null>(null);
  const loadMoreRef = React.useRef<HTMLDivElement | null>(null);

  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canReserve = hasPermission(PERMISSIONS.RESERVATIONS_CREATE);
  const createReservation = useCreateReservation();

  usePageHeader(
    'Tra cứu Tài liệu',
    'Tìm kiếm theo tên sách, tác giả, ISBN và theo dõi số lượng bản sao sẵn sàng theo thời gian thực.'
  );

  const { data: categories = [] } = useCategories();
  const { data: authors = [] } = useAuthors();

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteBooks({
    search: search.trim() || undefined,
    categoryId: categoryId || undefined,
    authorId: authorId || undefined,
    availability,
    pageSize: 9,
    sortBy: 'title',
  });

  const books = React.useMemo(() => data?.pages.flatMap((p) => p.items) ?? [], [data]);
  const totalCount = data?.pages[0]?.totalCount ?? 0;

  React.useEffect(() => {
    const node = loadMoreRef.current;
    if (!node || !hasNextPage) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { rootMargin: '240px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <div className="space-y-3">
      {/* Search & Filters Card */}
      <StickyFilterBar className="p-2 flex flex-wrap items-center gap-2.5">
        <div className="flex-1 min-w-[220px]">
          <Input
            leftIcon={<Search className="h-4 w-4" />}
            clearable
            placeholder="Tìm theo tên sách, mã ISBN, tên tác giả..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="w-full sm:w-44">
          <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">Tất cả thể loại</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="w-full sm:w-44">
          <Select value={authorId} onChange={(e) => setAuthorId(e.target.value)}>
            <option value="">Tất cả tác giả</option>
            {authors.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </div>
        <SegmentedControl
          value={availability}
          onChange={setAvailability}
          options={[
            { value: 'all', label: 'Tất cả' },
            { value: 'available', label: 'Còn sách' },
            { value: 'unavailable', label: 'Đang hết' },
          ]}
        />
      </StickyFilterBar>

      {isError ? (
        <ErrorFallback error={error} onRetry={refetch} />
      ) : isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-36 w-full rounded-[18px]" />
          ))}
        </div>
      ) : books.length === 0 ? (
        <div className="swift-card">
          <EmptyState
            title="Không tìm thấy đầu sách phù hợp"
            description="Thử thay đổi từ khóa tìm kiếm hoặc xóa bộ lọc thể loại."
          />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {books.map((book) => (
              <div
                key={book.id}
                className="swift-card swift-card-interactive light-sweep p-2.5 flex flex-col justify-between gap-2"
              >
                <div className="flex gap-2.5">
                  <div className="h-18 w-12.5 rounded-lg bg-gradient-to-br from-[#0A84FF]/15 to-[#5856D6]/20 border border-[var(--sys-separator)] flex items-center justify-center shrink-0 overflow-hidden">
                    {book.coverUrl ? (
                      <img
                        src={book.coverUrl}
                        alt={book.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <BookOpen className="h-5 w-5 text-[var(--sys-blue)]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone="indigo" className="px-1.5 py-0 text-[10.5px] leading-4">
                        {book.categoryName}
                      </Badge>
                      <span className="text-[10.5px] font-mono text-[var(--sys-label-tertiary)] tabular-nums">
                        {book.publishYear}
                      </span>
                    </div>
                    <h3
                      className="text-[13.5px] font-semibold text-[var(--sys-label)] leading-tight line-clamp-1"
                      title={book.title}
                    >
                      {book.title}
                    </h3>
                    <p className="text-[11.5px] text-[var(--sys-label-secondary)] truncate">
                      {book.authorName}
                    </p>
                    <p className="text-[10.5px] font-mono text-[var(--sys-label-tertiary)] truncate">
                      ISBN: {book.isbn}
                    </p>
                  </div>
                </div>

                <div className="pt-1.5 border-t border-[var(--sys-separator)] flex items-center justify-between gap-1.5">
                  <Badge
                    tone={book.isAvailable ? 'green' : 'orange'}
                    dot
                    className="px-1.5 py-0 text-[10.5px] leading-4"
                  >
                    {book.isAvailable
                      ? `Còn ${book.availableCopies}/${book.totalCopies} bản`
                      : `Hết sách (${book.totalCopies} bản)`}
                  </Badge>

                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="gray"
                      size="sm"
                      className="h-8 px-2.5 text-[11.5px] gap-1"
                      onClick={() => setSelectedBookId(book.id)}
                    >
                      <Eye className="h-3 w-3" />
                      Xem
                    </Button>
                    {canReserve && book.canReserve && (
                      <Button
                        variant="tinted"
                        size="sm"
                        className="h-8 w-8 px-0"
                        title="Đặt trước"
                        aria-label="Đặt trước"
                        loading={createReservation.isPending}
                        onClick={() => createReservation.mutate(book.id)}
                      >
                        <BookmarkPlus className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {hasNextPage ? (
            <div ref={loadMoreRef} className="flex justify-center py-4">
              {isFetchingNextPage && (
                <span className="inline-flex items-center gap-2 text-[12px] text-[var(--sys-label-secondary)]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Đang tải thêm tài liệu...
                </span>
              )}
            </div>
          ) : (
            <p className="text-center text-[11.5px] text-[var(--sys-label-tertiary)] py-1">
              Đã hiển thị tất cả {totalCount} đầu sách
            </p>
          )}
        </>
      )}

      <BookDetailSheet
        bookId={selectedBookId}
        onClose={() => setSelectedBookId(null)}
      />
    </div>
  );
}
