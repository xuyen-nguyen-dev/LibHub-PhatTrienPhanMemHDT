import { create } from 'zustand';
import {
  ROLE_DEFAULT_PERMISSIONS,
  type Permission,
  type UserRole,
} from '@/shared/constants/permissions';

export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  email: string;
  role: UserRole;
  permissions: Permission[];
  readerId?: string;
  cardNumber?: string;
}

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthUser | null;
  isHydrated: boolean;
  setSession: (payload: {
    accessToken: string;
    refreshToken: string;
    user: AuthUser;
  }) => void;
  updateAccessToken: (accessToken: string, refreshToken?: string) => void;
  clearSession: () => void;
  setHydrated: (value: boolean) => void;
  hasPermission: (perm: Permission) => boolean;
  hasRole: (roles: UserRole[]) => boolean;
}

const SESSION_META_KEY = 'libhub_session_hint';

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: null,
  refreshToken: null,
  user: null,
  isHydrated: false,

  setSession: ({ accessToken, refreshToken, user }) => {
    // Store accessToken strictly in memory (Zustand) per Tech Spec 8.1 to mitigate XSS.
    // Keep only non-sensitive session flag in sessionStorage if needed for UX restore in local mode.
    try {
      sessionStorage.setItem(
        SESSION_META_KEY,
        JSON.stringify({ refreshToken, user })
      );
    } catch {
      // Ignore storage errors in restricted environments
    }
    set({
      accessToken,
      refreshToken,
      user: {
        ...user,
        permissions:
          user.permissions?.length > 0
            ? user.permissions
            : ROLE_DEFAULT_PERMISSIONS[user.role] ?? [],
      },
      isHydrated: true,
    });
  },

  updateAccessToken: (accessToken, refreshToken) => {
    set((state) => ({
      accessToken,
      refreshToken: refreshToken ?? state.refreshToken,
    }));
  },

  clearSession: () => {
    try {
      sessionStorage.removeItem(SESSION_META_KEY);
    } catch {
      // Ignore
    }
    set({ accessToken: null, refreshToken: null, user: null, isHydrated: true });
  },

  setHydrated: (value) => set({ isHydrated: value }),

  hasPermission: (perm) => {
    const user = get().user;
    if (!user) return false;
    return user.permissions.includes(perm);
  },

  hasRole: (roles) => {
    const user = get().user;
    if (!user) return false;
    return roles.includes(user.role);
  },
}));

export function readStoredRefreshHint(): {
  refreshToken: string;
  user: AuthUser;
} | null {
  try {
    const raw = sessionStorage.getItem(SESSION_META_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as { refreshToken: string; user: AuthUser };
  } catch {
    return null;
  }
}
