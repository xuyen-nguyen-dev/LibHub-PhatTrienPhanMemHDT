import * as React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuthStore, readStoredRefreshHint } from '@/shared/stores/useAuthStore';
import { useUiStore } from '@/shared/stores/useUiStore';
import { PERMISSIONS, type Permission } from '@/shared/constants/permissions';
import { ROUTES } from '@/shared/constants/routes';
import { AppShell } from '@/shared/components/layout/AppShell';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { axiosClient } from '@/shared/api/axiosClient';
import { Skeleton } from '@/shared/components/ui/Controls';

const BookCatalogPage = React.lazy(() =>
  import('@/features/books/pages/BookCatalogPage').then((m) => ({ default: m.BookCatalogPage }))
);
const BookManagementPage = React.lazy(() =>
  import('@/features/books/pages/BookManagementPage').then((m) => ({
    default: m.BookManagementPage,
  }))
);
const MyLibraryCardPage = React.lazy(() =>
  import('@/features/readers/pages/MyLibraryCardPage').then((m) => ({
    default: m.MyLibraryCardPage,
  }))
);
const ReaderManagementPage = React.lazy(() =>
  import('@/features/readers/pages/ReaderManagementPage').then((m) => ({
    default: m.ReaderManagementPage,
  }))
);
const CirculationDeskPage = React.lazy(() =>
  import('@/features/loans/pages/CirculationDeskPage').then((m) => ({
    default: m.CirculationDeskPage,
  }))
);
const MyLoansPage = React.lazy(() =>
  import('@/features/loans/pages/MyLoansPage').then((m) => ({ default: m.MyLoansPage }))
);
const MyReservationsPage = React.lazy(() =>
  import('@/features/reservations/pages/MyReservationsPage').then((m) => ({
    default: m.MyReservationsPage,
  }))
);
const ReservationsManagementPage = React.lazy(() =>
  import('@/features/reservations/pages/ReservationsManagementPage').then((m) => ({
    default: m.ReservationsManagementPage,
  }))
);
const MyFinesPage = React.lazy(() =>
  import('@/features/fines/pages/MyFinesPage').then((m) => ({ default: m.MyFinesPage }))
);
const FineCollectionPage = React.lazy(() =>
  import('@/features/fines/pages/FineCollectionPage').then((m) => ({
    default: m.FineCollectionPage,
  }))
);
const DashboardPage = React.lazy(() =>
  import('@/features/reports/pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const AiBookAdvisorPage = React.lazy(() =>
  import('@/features/advisor/pages/AiBookAdvisorPage').then((m) => ({
    default: m.AiBookAdvisorPage,
  }))
);
const SystemSettingsPage = React.lazy(() =>
  import('@/features/settings/pages/SystemSettingsPage').then((m) => ({
    default: m.SystemSettingsPage,
  }))
);
const StaffManagementPage = React.lazy(() =>
  import('@/features/settings/pages/StaffManagementPage').then((m) => ({
    default: m.StaffManagementPage,
  }))
);

function RouteFallback() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-44 w-full rounded-[18px]" />
    </div>
  );
}

function ProtectedRoute({
  permission,
  children,
}: {
  permission?: Permission;
  children: React.ReactNode;
}) {
  const { user, accessToken, hasPermission } = useAuthStore();

  if (!user || !accessToken) {
    return <Navigate to={ROUTES.LOGIN} replace />;
  }

  if (permission && !hasPermission(permission)) {
    const fallback =
      user.role === 'Reader'
        ? ROUTES.CATALOG
        : user.role === 'Librarian'
          ? ROUTES.CIRCULATION
          : ROUTES.DASHBOARD;
    return <Navigate to={fallback} replace />;
  }

  return <React.Suspense fallback={<RouteFallback />}>{children}</React.Suspense>;
}

function DefaultHomeRedirect() {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Navigate to={ROUTES.LOGIN} replace />;
  if (user.role === 'Reader') return <Navigate to={ROUTES.CATALOG} replace />;
  if (user.role === 'Librarian') return <Navigate to={ROUTES.CIRCULATION} replace />;
  return <Navigate to={ROUTES.DASHBOARD} replace />;
}

export function AppRouter() {
  const { isHydrated, setSession, setHydrated, user } = useAuthStore();
  const apiMode = useUiStore((s) => s.apiMode);

  React.useEffect(() => {
    let active = true;
    async function hydrate() {
      const hint = readStoredRefreshHint();
      if (!hint) {
        if (active) setHydrated(true);
        return;
      }
      try {
        const res = await axiosClient.post<{
          accessToken: string;
          refreshToken: string;
        }>('/auth/refresh', {
          accessToken: '',
          refreshToken: hint.refreshToken,
        });
        if (active) {
          setSession({
            accessToken: res.data.accessToken,
            refreshToken: res.data.refreshToken,
            user: hint.user,
          });
        }
      } catch {
        if (active) setHydrated(true);
      }
    }
    void hydrate();
    return () => {
      active = false;
    };
  }, [apiMode, setHydrated, setSession]);

  if (!isHydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--sys-bg)] text-[14px] text-[var(--sys-label-secondary)]">
        Đang khởi tạo phiên làm việc...
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path={ROUTES.LOGIN} element={user ? <DefaultHomeRedirect /> : <LoginPage />} />
        <Route
          path={ROUTES.REGISTER}
          element={user ? <DefaultHomeRedirect /> : <RegisterPage />}
        />

        <Route
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route path={ROUTES.HOME} element={<DefaultHomeRedirect />} />

          <Route
            path={ROUTES.CATALOG}
            element={
              <ProtectedRoute permission={PERMISSIONS.BOOKS_VIEW}>
                <BookCatalogPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.MY_CARD}
            element={
              <ProtectedRoute permission={PERMISSIONS.CARDS_ME}>
                <MyLibraryCardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.MY_LOANS}
            element={
              <ProtectedRoute permission={PERMISSIONS.LOANS_ME}>
                <MyLoansPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.MY_RESERVATIONS}
            element={
              <ProtectedRoute permission={PERMISSIONS.RESERVATIONS_ME}>
                <MyReservationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.MY_FINES}
            element={
              <ProtectedRoute permission={PERMISSIONS.FINES_ME}>
                <MyFinesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ADVISOR}
            element={
              <ProtectedRoute permission={PERMISSIONS.ADVISOR_USE}>
                <AiBookAdvisorPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.DASHBOARD}
            element={
              <ProtectedRoute permission={PERMISSIONS.REPORTS_VIEW}>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.CIRCULATION}
            element={
              <ProtectedRoute permission={PERMISSIONS.LOANS_CREATE}>
                <CirculationDeskPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.BOOKS_ADMIN}
            element={
              <ProtectedRoute permission={PERMISSIONS.BOOKS_MANAGE}>
                <BookManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.READERS_ADMIN}
            element={
              <ProtectedRoute permission={PERMISSIONS.READERS_MANAGE}>
                <ReaderManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.RESERVATIONS_ADMIN}
            element={
              <ProtectedRoute permission={PERMISSIONS.RESERVATIONS_MANAGE}>
                <ReservationsManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.FINES_ADMIN}
            element={
              <ProtectedRoute permission={PERMISSIONS.FINES_COLLECT}>
                <FineCollectionPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.STAFF}
            element={
              <ProtectedRoute permission={PERMISSIONS.USERS_MANAGE}>
                <StaffManagementPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.SETTINGS}
            element={
              <ProtectedRoute permission={PERMISSIONS.SETTINGS_VIEW}>
                <SystemSettingsPage />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route path="*" element={<DefaultHomeRedirect />} />
      </Routes>
    </BrowserRouter>
  );
}
