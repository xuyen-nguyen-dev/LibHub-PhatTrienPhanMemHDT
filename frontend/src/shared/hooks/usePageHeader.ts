import * as React from 'react';
import { useUiStore } from '@/shared/stores/useUiStore';

/**
 * Syncs the active page's title and subtitle into the top AppShell toolbar.
 */
export function usePageHeader(title: string, subtitle?: string | null) {
  const setPageHeader = useUiStore((s) => s.setPageHeader);

  React.useLayoutEffect(() => {
    setPageHeader(title, subtitle ?? null);
    return () => setPageHeader(null, null);
  }, [title, subtitle, setPageHeader]);
}
