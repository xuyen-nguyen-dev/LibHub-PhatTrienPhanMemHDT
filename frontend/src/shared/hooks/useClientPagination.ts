import * as React from 'react';

/**
 * Slices an already-loaded list into pages for use with DataTablePagination.
 * Call `setPage(1)` whenever the underlying list is filtered or searched.
 */
export function useClientPagination<T>(items: T[], pageSize = 20) {
  const [page, setPage] = React.useState(1);

  const totalCount = items.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(page, totalPages);

  React.useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const pageItems = React.useMemo(
    () => items.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [items, currentPage, pageSize]
  );

  return { page: currentPage, pageSize, totalCount, pageItems, setPage };
}
