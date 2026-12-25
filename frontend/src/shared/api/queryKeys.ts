export const queryKeys = {
  books: {
    all: ['books'] as const,
    list: (params: Record<string, unknown>) => ['books', 'list', params] as const,
    detail: (id: string) => ['books', 'detail', id] as const,
    authors: ['books', 'authors'] as const,
    categories: ['books', 'categories'] as const,
  },
  readers: {
    all: ['readers'] as const,
    list: (params: Record<string, unknown>) => ['readers', 'list', params] as const,
    detail: (id: string) => ['readers', 'detail', id] as const,
    myQr: ['readers', 'me', 'qr'] as const,
    myCard: ['readers', 'me', 'card'] as const,
  },
  loans: {
    all: ['loans'] as const,
    list: (params: Record<string, unknown>) => ['loans', 'list', params] as const,
    myLoans: (params: Record<string, unknown>) => ['loans', 'me', params] as const,
  },
  reservations: {
    all: ['reservations'] as const,
    my: ['reservations', 'me'] as const,
    admin: (params: Record<string, unknown>) => ['reservations', 'admin', params] as const,
  },
  fines: {
    all: ['fines'] as const,
    my: ['fines', 'me'] as const,
    admin: (params: Record<string, unknown>) => ['fines', 'admin', params] as const,
  },
  reports: {
    dashboard: (params?: Record<string, unknown>) => ['reports', 'dashboard', params ?? {}] as const,
    forecast: ['reports', 'forecast'] as const,
  },
  notifications: {
    my: ['notifications', 'me'] as const,
  },
  settings: {
    all: ['settings'] as const,
    staff: ['settings', 'staff'] as const,
  },
};
