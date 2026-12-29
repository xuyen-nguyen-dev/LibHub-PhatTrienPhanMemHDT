import * as React from 'react';
import { createPortal } from 'react-dom';
import { Plus, Search, Pencil, Trash2, CopyPlus, Tags, MoreHorizontal, BookOpen } from 'lucide-react';
import { useBooks, useCategories, useDeleteBook } from '@/features/books/hooks/useBooks';
import type { BookModel } from '@/features/books/models/bookModel';
import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';
import { Select } from '@/shared/components/ui/Select';
import { Badge } from '@/shared/components/ui/Badge';
import { DataTablePagination } from '@/shared/components/common/DataTablePagination';
import { ConfirmSheet } from '@/shared/components/common/ConfirmSheet';
import { EmptyState } from '@/shared/components/common/EmptyState';
import { ErrorFallback } from '@/shared/components/common/ErrorFallback';
import { StickyFilterBar } from '@/shared/components/common/StickyFilterBar';
import { BookFormDialog } from '@/features/books/components/BookFormDialog';
import { BookCopyDrawer } from '@/features/books/components/BookCopyDrawer';
import { AuthorCategoryDialog } from '@/features/books/components/AuthorCategoryDialog';
import { usePageHeader } from '@/shared/hooks/usePageHeader';

const MENU_WIDTH = 192;
const MENU_HEIGHT = 132;

function RowActionsMenu({
  onCopies,
  onEdit,
  onDelete,
}: {
  onCopies: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [pos, setPos] = React.useState<{ top: number; left: number } | null>(null);
  const btnRef = React.useRef<HTMLButtonElement>(null);

  const toggle = () => {
    if (!open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      const left = Math.min(Math.max(8, r.right - MENU_WIDTH), window.innerWidth - MENU_WIDTH - 8);
      const top =
        r.bottom + MENU_HEIGHT + 8 > window.innerHeight
          ? Math.max(8, r.top - MENU_HEIGHT - 8)
          : r.bottom + 6;
      setPos({ top, left });
    }
    setOpen((v) => !v);
  };

  React.useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const itemClass =
    'w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium text-left transition-colors cursor-pointer hover:bg-[var(--sys-fill-secondary)]';

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={toggle}
        title="Thao tác"
        aria-label="Thao tác"
        aria-haspopup="menu"
        aria-expanded={open}
        className="h-8 w-8 rounded-full flex items-center justify-center text-[var(--sys-label-secondary)] bg-white/60 dark:bg-white/10 border border-white/50 dark:border-white/12 hover:bg-white/90 dark:hover:bg-white/16 hover:text-[var(--sys-label)] transition-colors cursor-pointer"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {open &&
        pos &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[60]" onClick={() => setOpen(false)} />
            <div
              role="menu"
              className="fixed z-[61] w-48 rounded-2xl border border-[var(--sys-separator)] bg-[var(--sys-bg-elevated)] backdrop-blur-xl shadow-2xl p-1.5 animate-menu-pop"
              style={{ top: pos.top, left: pos.left }}
            >
              <button
                type="button"
                role="menuitem"
                autoFocus
                onClick={() => {
                  setOpen(false);
                  onCopies();
                }}
                className={itemClass}
              >
                <CopyPlus className="h-4 w-4 text-[var(--sys-blue)]" />
                Quản lý bản sao
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onEdit();
                }}
                className={itemClass}
              >
                <Pencil className="h-4 w-4 text-[var(--sys-label-secondary)]" />
                Chỉnh sửa đầu sách
              </button>
              <div className="my-1 h-px bg-[var(--sys-separator)]" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onDelete();
                }}
                className={`${itemClass} text-[var(--sys-red)] hover:bg-[var(--sys-red)]/10`}
              >
                <Trash2 className="h-4 w-4" />
                Xóa đầu sách
              </button>
            </div>
          </>,
          document.body
        )}
    </>
  );
}

export function BookManagementPage() {
  const [search, setSearch] = React.useState('');
  const [categoryId, setCategoryId] = React.useState('');
  const [page, setPage] = React.useState(1);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingBook, setEditingBook] = React.useState<BookModel | null>(null);
  const [copyBookId, setCopyBookId] = React.useState<string | null>(null);
  const [metaDialogOpen, setMetaDialogOpen] = React.useState(false);
  const [deletingBook, setDeletingBook] = React.useState<BookModel | null>(null);

  const { data: categories = [] } = useCategories();
  const { data, isLoading, isError, error, refetch } = useBooks({
    search: search.trim() || undefined,
    categoryId: categoryId || undefined,
    page,
    pageSize: 20,
  });

  const deleteBook = useDeleteBook();

  usePageHeader(
    'Quản lý Đầu sách & Bản sao',
    'Biên mục đầu sách, quản lý bản sao vật lý trên kệ và bảo toàn ràng buộc xóa QT10.'
  );

  const handleConfirmDelete = async () => {
    if (!deletingBook) return;
    await deleteBook.mutateAsync(deletingBook.id);
    setDeletingBook(null);
  };

  return (
    <div className="h-[calc(100vh-7.5rem)] flex flex-col gap-3">
      <StickyFilterBar className="shrink-0 p-2 flex flex-wrap items-center gap-2.5">
        <div className="flex-1 min-w-[220px]">
          <Input
            leftIcon={<Search className="h-4 w-4" />}
            clearable
            placeholder="Tìm tên sách, ISBN hoặc tác giả..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="w-full sm:w-48">
          <Select
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tất cả thể loại</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="gray" onClick={() => setMetaDialogOpen(true)}>
            <Tags className="h-4 w-4" />
            Tác giả & Thể loại
          </Button>
          <Button
            variant="filled"
            onClick={() => {
              setEditingBook(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Thêm đầu sách
          </Button>
        </div>
      </StickyFilterBar>

      {isError ? (
        <ErrorFallback error={error} onRetry={refetch} />
      ) : (
        <div className="swift-card overflow-hidden flex-1 flex flex-col min-h-0">
          <div className="overflow-auto flex-1 min-h-0">
            <table className="table-sticky-head w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--sys-separator)] text-[12px] font-semibold uppercase tracking-wider text-[var(--sys-label-tertiary)] bg-[var(--sys-bg-tertiary)]/60">
                  <th className="px-3.5 py-2.5 whitespace-nowrap text-center">Ảnh bìa</th>
                  <th className="px-3.5 py-2.5">Đầu sách / ISBN</th>
                  <th className="px-3.5 py-2.5">Tác giả & Thể loại</th>
                  <th className="px-3.5 py-2.5">Giá bìa</th>
                  <th className="px-3.5 py-2.5">Tồn kho</th>
                  <th className="px-3.5 py-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--sys-separator)] text-[13.5px]">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-3.5 py-10 text-center text-[var(--sys-label-tertiary)]">
                      Đang tải dữ liệu danh mục...
                    </td>
                  </tr>
                ) : !data || data.items.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <EmptyState title="Chưa có đầu sách nào" />
                    </td>
                  </tr>
                ) : (
                  data.items.map((book) => (
                    <tr
                      key={book.id}
                      className="hover:bg-[var(--sys-fill-tertiary)]/70 transition-colors"
                    >
                      <td className="px-3.5 py-1.5">
                        <div className="h-12 w-9 mx-auto rounded-lg overflow-hidden border border-[var(--sys-separator)] bg-gradient-to-br from-[#0A84FF]/15 to-[#5856D6]/20 flex items-center justify-center shrink-0">
                          {book.coverUrl ? (
                            <img
                              src={book.coverUrl}
                              alt={book.title}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <BookOpen className="h-4 w-4 text-[var(--sys-blue)]" />
                          )}
                        </div>
                      </td>
                      <td className="px-3.5 py-1.5">
                        <div className="font-semibold text-[var(--sys-label)]">{book.title}</div>
                        <div className="text-[12px] font-mono text-[var(--sys-label-tertiary)]">
                          ISBN {book.isbn} • {book.publisher} ({book.publishYear})
                        </div>
                      </td>
                      <td className="px-3.5 py-1.5">
                        <div className="text-[var(--sys-label)]">{book.authorName}</div>
                        <Badge tone="indigo" className="mt-0.5">
                          {book.categoryName}
                        </Badge>
                      </td>
                      <td className="px-3.5 py-1.5 tabular-nums font-medium">
                        {book.formattedPrice}
                      </td>
                      <td className="px-3.5 py-1.5">
                        <Badge tone={book.isAvailable ? 'green' : 'orange'} dot>
                          {book.availableCopies} / {book.totalCopies} sẵn sàng
                        </Badge>
                      </td>
                      <td className="px-3.5 py-1.5">
                        <div className="flex items-center justify-end">
                          <RowActionsMenu
                            onCopies={() => setCopyBookId(book.id)}
                            onEdit={() => {
                              setEditingBook(book);
                              setFormOpen(true);
                            }}
                            onDelete={() => setDeletingBook(book)}
                          />
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {data && (
            <div className="shrink-0">
              <DataTablePagination
                page={data.page}
                pageSize={data.pageSize}
                totalCount={data.totalCount}
                onPageChange={setPage}
              />
            </div>
          )}
        </div>
      )}

      <BookFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editingBook={editingBook}
      />

      <BookCopyDrawer
        bookId={copyBookId}
        onClose={() => setCopyBookId(null)}
      />

      <AuthorCategoryDialog
        open={metaDialogOpen}
        onClose={() => setMetaDialogOpen(false)}
      />

      <ConfirmSheet
        open={Boolean(deletingBook)}
        onClose={() => setDeletingBook(null)}
        onConfirm={handleConfirmDelete}
        loading={deleteBook.isPending}
        destructive
        confirmLabel="Xóa đầu sách"
        title="Xác nhận xóa đầu sách"
        description={
          <>
            Bạn có chắc muốn xóa đầu sách <strong>{deletingBook?.title}</strong>? Hệ thống sẽ từ
            chối nếu đầu sách vẫn còn bản sao đang được mượn hoặc đặt trước (<strong>QT10</strong>).
          </>
        }
      />
    </div>
  );
}
