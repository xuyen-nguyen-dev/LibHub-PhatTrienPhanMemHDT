import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ApiTransportMode = 'live' | 'local';
export type SidebarLayoutMode = 'open' | 'dock';

interface UiState {
  theme: ThemeMode;
  sidebarOpen: boolean;
  sidebarMode: SidebarLayoutMode;
  reduceMotion: boolean;
  glassFrost: number;
  apiMode: ApiTransportMode;
  headerTitle: string | null;
  headerSubtitle: string | null;
  setTheme: (theme: ThemeMode) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setSidebarMode: (mode: SidebarLayoutMode) => void;
  toggleSidebarMode: () => void;
  setReduceMotion: (reduce: boolean) => void;
  setGlassFrost: (frost: number) => void;
  setApiMode: (mode: ApiTransportMode) => void;
  setHeaderTitle: (title: string | null) => void;
  setPageHeader: (title: string | null, subtitle?: string | null) => void;
}

const THEME_KEY = 'libhub_theme';
const API_MODE_KEY = 'libhub_api_mode';
const SIDEBAR_MODE_KEY = 'libhub_sidebar_mode';
const REDUCE_MOTION_KEY = 'libhub_reduce_motion';

function applyThemeToDom(mode: ThemeMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const isDark = mode === 'dark' || (mode === 'system' && prefersDark);
  root.classList.toggle('dark', isDark);
}

const initialTheme = (() => {
  try {
    const saved = localStorage.getItem(THEME_KEY) as ThemeMode | null;
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch {
    // Ignore
  }
  return 'light';
})();

const initialApiMode: ApiTransportMode = (() => {
  const envDefault = import.meta.env.VITE_API_MODE;
  if (envDefault === 'local' || envDefault === 'live') return envDefault;
  try {
    const saved = localStorage.getItem(API_MODE_KEY) as ApiTransportMode | null;
    if (saved === 'local' || saved === 'live') return saved;
  } catch {
    // Ignore
  }
  return 'live';
})();

const initialSidebarMode: SidebarLayoutMode = (() => {
  try {
    const saved = localStorage.getItem(SIDEBAR_MODE_KEY) as SidebarLayoutMode | null;
    if (saved === 'open' || saved === 'dock') return saved;
  } catch {
    // Ignore
  }
  return 'open';
})();

const initialReduceMotion = (() => {
  try {
    return localStorage.getItem(REDUCE_MOTION_KEY) === 'true';
  } catch {
    return false;
  }
})();

applyThemeToDom(initialTheme);

export const useUiStore = create<UiState>((set) => ({
  theme: initialTheme,
  sidebarOpen: false,
  sidebarMode: initialSidebarMode,
  reduceMotion: initialReduceMotion,
  glassFrost: 100,
  apiMode: initialApiMode,
  headerTitle: null,
  headerSubtitle: null,

  setTheme: (theme) => {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore
    }
    applyThemeToDom(theme);
    set({ theme });
  },

  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),

  setSidebarMode: (sidebarMode) => {
    try {
      localStorage.setItem(SIDEBAR_MODE_KEY, sidebarMode);
    } catch {
      // Ignore
    }
    set({ sidebarMode });
  },

  toggleSidebarMode: () =>
    set((s) => {
      const next: SidebarLayoutMode = s.sidebarMode === 'open' ? 'dock' : 'open';
      try {
        localStorage.setItem(SIDEBAR_MODE_KEY, next);
      } catch {
        // Ignore
      }
      return { sidebarMode: next };
    }),

  setReduceMotion: (reduceMotion) => {
    try {
      localStorage.setItem(REDUCE_MOTION_KEY, String(reduceMotion));
    } catch {
      // Ignore
    }
    set({ reduceMotion });
  },

  setGlassFrost: (glassFrost) => set({ glassFrost }),

  setApiMode: (apiMode) => {
    try {
      localStorage.setItem(API_MODE_KEY, apiMode);
    } catch {
      // Ignore
    }
    set({ apiMode });
  },

  setHeaderTitle: (headerTitle) => set({ headerTitle }),
  setPageHeader: (headerTitle, headerSubtitle = null) =>
    set({ headerTitle, headerSubtitle }),
}));
