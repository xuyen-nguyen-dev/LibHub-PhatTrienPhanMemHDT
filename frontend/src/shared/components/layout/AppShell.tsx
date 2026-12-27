import * as React from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CreditCard,
  LayoutDashboard,
  ArrowLeftRight,
  Users,
  Clock,
  Receipt,
  Sparkles,
  Settings,
  ShieldCheck,
  Bell,
  Sun,
  Moon,
  Monitor,
  LogOut,
  Menu,
  X,
  KeyRound,
  Library,
  CheckCheck,
  ChevronLeft,
  Search,
} from 'lucide-react';
import { useAuthStore } from '@/shared/stores/useAuthStore';
import { useUiStore, type ThemeMode } from '@/shared/stores/useUiStore';
import { PERMISSIONS, type Permission } from '@/shared/constants/permissions';
import { ROUTES } from '@/shared/constants/routes';
import { cn } from '@/shared/utils/cn';
import { Badge } from '@/shared/components/ui/Badge';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useMyNotifications,
} from '@/features/notifications/notificationsModule';
import { formatDateTime } from '@/shared/utils/formatDate';
import { ChangePasswordDialog } from '@/features/auth/components/ChangePasswordDialog';
import { ConfirmSheet } from '@/shared/components/common/ConfirmSheet';

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  permission: Permission;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Chính',
    items: [
      {
        label: 'Bảng điều khiển',
        to: ROUTES.DASHBOARD,
        icon: LayoutDashboard,
        permission: PERMISSIONS.REPORTS_VIEW,
      },
    ],
  },
  {
    title: 'Lưu thông & Quầy',
    items: [
      {
        label: 'Quầy Mượn / Trả',
        to: ROUTES.CIRCULATION,
        icon: ArrowLeftRight,
        permission: PERMISSIONS.LOANS_CREATE,
      },
      {
        label: 'Đặt trước (48h)',
        to: ROUTES.RESERVATIONS_ADMIN,
        icon: Clock,
        permission: PERMISSIONS.RESERVATIONS_MANAGE,
      },
      {
        label: 'Thu tiền phạt',
        to: ROUTES.FINES_ADMIN,
        icon: Receipt,
        permission: PERMISSIONS.FINES_COLLECT,
      },
    ],
  },
  {
    title: 'Tài liệu & Bạn đọc',
    items: [
      {
        label: 'Tra cứu Sách',
        to: ROUTES.CATALOG,
        icon: BookOpen,
        permission: PERMISSIONS.BOOKS_VIEW,
      },
      {
        label: 'Quản lý Đầu sách',
        to: ROUTES.BOOKS_ADMIN,
        icon: Library,
        permission: PERMISSIONS.BOOKS_MANAGE,
      },
      {
        label: 'Bạn đọc & Thẻ',
        to: ROUTES.READERS_ADMIN,
        icon: Users,
        permission: PERMISSIONS.READERS_MANAGE,
      },
    ],
  },
  {
    title: 'Cá nhân Bạn đọc',
    items: [
      {
        label: 'Thẻ QR Động',
        to: ROUTES.MY_CARD,
        icon: CreditCard,
        permission: PERMISSIONS.CARDS_ME,
      },
      {
        label: 'Sách đang mượn',
        to: ROUTES.MY_LOANS,
        icon: ArrowLeftRight,
        permission: PERMISSIONS.LOANS_ME,
      },
      {
        label: 'Đặt trước của tôi',
        to: ROUTES.MY_RESERVATIONS,
        icon: Clock,
        permission: PERMISSIONS.RESERVATIONS_ME,
      },
      {
        label: 'Công nợ & Phạt',
        to: ROUTES.MY_FINES,
        icon: Receipt,
        permission: PERMISSIONS.FINES_ME,
      },
      {
        label: 'Trợ lý AI Gợi ý',
        to: ROUTES.ADVISOR,
        icon: Sparkles,
        permission: PERMISSIONS.ADVISOR_USE,
      },
    ],
  },
  {
    title: 'Quản trị',
    items: [
      {
        label: 'Nhân sự & Quyền',
        to: ROUTES.STAFF,
        icon: ShieldCheck,
        permission: PERMISSIONS.USERS_MANAGE,
      },
      {
        label: 'Tham số Quy tắc',
        to: ROUTES.SETTINGS,
        icon: Settings,
        permission: PERMISSIONS.SETTINGS_VIEW,
      },
    ],
  },
];

function SidebarNav({ groups, docked }: { groups: NavGroup[]; docked: boolean }) {
  const location = useLocation();
  const navRef = React.useRef<HTMLElement>(null);
  const [pill, setPill] = React.useState<{
    top: number;
    left: number;
    width: number;
    height: number;
  } | null>(null);

  const updatePill = React.useCallback(() => {
    const nav = navRef.current;
    if (!nav) return;
    const active = nav.querySelector<HTMLElement>('[data-nav-active="true"]');
    if (!active) {
      setPill(null);
      return;
    }
    const navRect = nav.getBoundingClientRect();
    const rect = active.getBoundingClientRect();
    setPill({
      top: rect.top - navRect.top + nav.scrollTop,
      left: rect.left - navRect.left,
      width: rect.width,
      height: rect.height,
    });
  }, []);

  React.useLayoutEffect(() => {
    updatePill();
  }, [location.pathname, docked, updatePill]);

  React.useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const observer = new ResizeObserver(updatePill);
    observer.observe(nav);
    nav.addEventListener('scroll', updatePill, { passive: true });
    window.addEventListener('resize', updatePill);
    return () => {
      observer.disconnect();
      nav.removeEventListener('scroll', updatePill);
      window.removeEventListener('resize', updatePill);
    };
  }, [updatePill]);

  return (
    <nav
      ref={navRef}
      className={cn(
        'relative flex-1 overflow-y-auto pb-3',
        docked ? 'px-2.5' : 'px-3'
      )}
    >
      {pill && (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-full bg-white shadow-[0_6px_18px_rgba(0,0,0,0.18)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            top: pill.top,
            left: pill.left,
            width: pill.width,
            height: pill.height,
          }}
        />
      )}

      <div className="space-y-4">
        {groups.map((group) => (
          <div key={group.title} className="space-y-1">
            {!docked && (
              <div className="px-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.1em] text-white/85">
                <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-tr from-[#38BDF8] to-[#A855F7] shadow-[0_0_8px_rgba(56,189,248,0.8)] shrink-0" />
                <span className="truncate">{group.title}</span>
                <span className="h-px flex-1 bg-gradient-to-r from-white/20 to-transparent" />
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    title={docked ? item.label : undefined}
                    data-nav-active={active ? 'true' : undefined}
                    className={cn(
                      'relative z-10 flex items-center rounded-full text-[13px] transition-colors duration-200',
                      docked ? 'justify-center h-10 w-full px-0' : 'gap-2.5 px-3.5 py-2',
                      active
                        ? 'text-[#0B2545] font-semibold'
                        : 'font-medium text-white/80 hover:bg-white/12 hover:text-white'
                    )}
                  >
                    <Icon className="h-[17px] w-[17px] shrink-0 stroke-[2]" />
                    {!docked && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </nav>
  );
}

const ROLE_LABELS = {
  Admin: 'Quản trị viên',
  Librarian: 'Thủ thư',
  Reader: 'Bạn đọc',
} as const;

const ROUTE_HEADERS: Record<string, { title: string; subtitle: string }> = {
  [ROUTES.DASHBOARD]: {
    title: 'Bảng điều khiển',
    subtitle: 'Tổng quan vận hành, lưu thông sách và chỉ số thư viện theo thời gian thực.',
  },
  [ROUTES.CATALOG]: {
    title: 'Tra cứu Tài liệu',
    subtitle: 'Tìm kiếm theo tên sách, tác giả, ISBN và theo dõi số lượng bản sao sẵn sàng theo thời gian thực.',
  },
  [ROUTES.MY_CARD]: {
    title: 'Thẻ Thư viện QR Động',
    subtitle: 'Xuất trình mã QR tại quầy thủ thư để mượn sách. Mã tự động xoay vòng mỗi 30 giây và hết hạn sau 60 giây (QT09).',
  },
  [ROUTES.MY_LOANS]: {
    title: 'Sách đang mượn & Lịch sử',
    subtitle: 'Theo dõi hạn trả và gia hạn trực tuyến tối đa 2 lần (QT03) khi sách chưa quá hạn và không có người đặt trước.',
  },
  [ROUTES.MY_RESERVATIONS]: {
    title: 'Hàng chờ Đặt trước của tôi',
    subtitle: 'Xếp hàng theo thứ tự FIFO (QT08). Khi có sách trả về, hệ thống giữ bản sao cho bạn tối đa 48 giờ.',
  },
  [ROUTES.MY_FINES]: {
    title: 'Công nợ & Khoản phạt',
    subtitle: 'Theo quy tắc QT05, bạn đọc còn khoản phạt chưa thanh toán sẽ tạm ngưng quyền mượn sách mới đến khi hoàn tất nộp tại quầy.',
  },
  [ROUTES.ADVISOR]: {
    title: 'Trợ lý AI Gợi ý Sách',
    subtitle: 'Context Grounding dựa trên dữ liệu kho sách thực tế kèm cơ chế Fallback nội bộ (EXT-02).',
  },
  [ROUTES.CIRCULATION]: {
    title: 'Quầy Lưu thông Thủ thư',
    subtitle: 'Nghiệp vụ mượn sách, nhận trả sách, tính phạt tự động và gia hạn cho bạn đọc.',
  },
  [ROUTES.BOOKS_ADMIN]: {
    title: 'Quản lý Đầu sách & Bản sao',
    subtitle: 'Biên mục đầu sách, quản lý bản sao vật lý trên kệ và bảo toàn ràng buộc xóa QT10.',
  },
  [ROUTES.READERS_ADMIN]: {
    title: 'Quản lý Bạn đọc & Thẻ Thư viện',
    subtitle: 'Cấp mới, gia hạn thời hạn thẻ, khóa/mở khóa thẻ (QT02) và theo dõi rủi ro trả trễ (EXT-03).',
  },
  [ROUTES.RESERVATIONS_ADMIN]: {
    title: 'Điều phối Đặt trước (QT08)',
    subtitle: 'Theo dõi hàng chờ FIFO theo đầu sách và thời hạn giữ sách 48 giờ tại quầy.',
  },
  [ROUTES.FINES_ADMIN]: {
    title: 'Quản lý & Thu tiền phạt',
    subtitle: 'Ghi nhận thu tiền phạt trực tiếp tại quầy (FR-06.1) để mở khóa quyền mượn cho bạn đọc (QT05).',
  },
  [ROUTES.STAFF]: {
    title: 'Quản lý Nhân sự & Phân quyền',
    subtitle: 'Cấp phát và kiểm soát trạng thái hoạt động của tài khoản Thủ thư và Quản trị viên.',
  },
  [ROUTES.SETTINGS]: {
    title: 'Cài đặt Giao diện & Tham số Hệ thống',
    subtitle: 'Tùy chỉnh hiệu ứng chuyển động không gian kính mờ và cấu hình động bộ quy tắc QT01–QT11.',
  },
};

export function AppShell() {
  const { user, hasPermission, clearSession } = useAuthStore();
  const {
    theme,
    setTheme,
    sidebarOpen,
    setSidebarOpen,
    sidebarMode,
    toggleSidebarMode,
    reduceMotion,
    headerTitle,
    headerSubtitle,
  } = useUiStore();
  const location = useLocation();
  const navigate = useNavigate();

  const fallbackHeader = ROUTE_HEADERS[location.pathname];
  const resolvedTitle = headerTitle ?? fallbackHeader?.title ?? null;
  const resolvedSubtitle = headerSubtitle ?? fallbackHeader?.subtitle ?? null;

  const [notifOpen, setNotifOpen] = React.useState(false);
  const [changePwdOpen, setChangePwdOpen] = React.useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = React.useState(false);
  const [cmdOpen, setCmdOpen] = React.useState(false);
  const [cmdQuery, setCmdQuery] = React.useState('');

  const { data: notifications = [] } = useMyNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const isDock = sidebarMode === 'dock';

  React.useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname, setSidebarOpen]);

  // Global keyboard shortcuts: Cmd/Ctrl+K for Command Search, "[" for Sidebar Dock toggle
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (
        e.key === '[' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)
      ) {
        toggleSidebarMode();
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleSidebarMode]);

  const visibleGroups = React.useMemo(() => {
    return NAV_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter((item) => hasPermission(item.permission)),
    })).filter((g) => g.items.length > 0);
  }, [hasPermission]);

  const flatItems = React.useMemo(
    () => visibleGroups.flatMap((g) => g.items.map((item) => ({ ...item, group: g.title }))),
    [visibleGroups]
  );

  const filteredCmdItems = React.useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    if (!q) return flatItems;
    return flatItems.filter(
      (i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q)
    );
  }, [cmdQuery, flatItems]);

  const handleLogout = () => {
    clearSession();
    navigate(ROUTES.LOGIN, { replace: true });
  };

  const renderSidebarBody = (docked: boolean) => (
    <div className="flex flex-col h-full text-white">
      {/* Brand header */}
      <div
        className={cn(
          'pt-4 pb-3 flex items-center justify-between',
          docked ? 'px-3 justify-center' : 'px-4'
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9.5 w-9.5 rounded-[12px] bg-white text-[#0B3B6E] flex items-center justify-center shadow-md shrink-0">
            <BookOpen className="h-5 w-5 stroke-[2.2]" />
          </div>
          {!docked && (
            <div className="min-w-0">
              <div className="text-[15.5px] font-bold tracking-[-0.02em] text-white leading-tight truncate">
                LibHub
              </div>
              <div className="text-[11px] font-medium text-white/65 truncate">
                Academic Library
              </div>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-full text-white/75 hover:bg-white/15 cursor-pointer"
          aria-label="Đóng menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Glowing Command Palette Trigger (⌘K) */}
      <div className={cn('pb-3', docked ? 'px-2.5' : 'px-3.5')}>
        <button
          type="button"
          onClick={() => {
            setCmdQuery('');
            setCmdOpen(true);
          }}
          title="Tìm nhanh chức năng (Ctrl+K / ⌘K)"
          className={cn(
            'w-full flex items-center rounded-full bg-white/12 hover:bg-white/18 border border-white/18 transition-all cursor-pointer',
            docked ? 'justify-center h-10 px-0' : 'justify-between h-10 px-2.5 gap-2'
          )}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-6.5 w-6.5 rounded-full bg-gradient-to-tr from-[#38BDF8] via-[#3B82F6] to-[#A855F7] shadow-[0_0_12px_rgba(56,189,248,0.6)] flex items-center justify-center shrink-0">
              <Search className="h-3.5 w-3.5 text-white" />
            </span>
            {!docked && (
              <span className="text-[12.5px] text-white/80 truncate">Tìm nhanh...</span>
            )}
          </div>
          {!docked && (
            <kbd className="rounded-md bg-white/14 px-1.5 py-0.5 text-[10.5px] font-semibold text-white/85">
              ⌘K
            </kbd>
          )}
        </button>
      </div>

      {/* Navigation Groups */}
      <SidebarNav groups={visibleGroups} docked={docked} />

      {/* Bottom Notification Shortcut & User Profile */}
      <div className={cn('p-3 border-t border-white/14 space-y-2', docked && 'px-2.5')}>
        <button
          type="button"
          onClick={() => setNotifOpen((v) => !v)}
          className={cn(
            'w-full flex items-center rounded-full hover:bg-white/12 text-white/85 transition-colors cursor-pointer',
            docked ? 'justify-center h-9' : 'justify-between px-3 py-1.5'
          )}
          title="Thông báo"
        >
          <span className="flex items-center gap-2.5 text-[13px] font-medium">
            <Bell className="h-4 w-4" />
            {!docked && <span>Thông báo</span>}
          </span>
          {!docked && unreadCount > 0 && (
            <span className="h-5 min-w-[20px] px-1.5 rounded-full bg-[var(--sys-red)] text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
              {unreadCount}
            </span>
          )}
        </button>

        <div
          className={cn(
            'rounded-2xl bg-white/10 border border-white/14 flex items-center gap-2.5',
            docked ? 'p-1.5 justify-center' : 'p-2.5'
          )}
        >
          <div className="relative shrink-0">
            <div className="h-8.5 w-8.5 rounded-full bg-gradient-to-br from-[#38BDF8] to-[#2563EB] text-white font-semibold text-[12px] flex items-center justify-center">
              {user?.fullName
                ?.split(' ')
                .slice(-2)
                .map((p) => p[0])
                .join('')
                .toUpperCase() || 'LH'}
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#10B981] ring-2 ring-[#0E315D]" />
          </div>
          {!docked && (
            <div className="min-w-0 flex-1">
              <div className="text-[12.5px] font-semibold text-white truncate">
                {user?.fullName}
              </div>
              <div className="text-[11px] text-white/65 truncate">
                {user ? ROLE_LABELS[user.role] : ''}
              </div>
            </div>
          )}
        </div>

        {!docked && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setChangePwdOpen(true)}
              className="flex-1 flex items-center justify-center gap-1.5 h-8 rounded-full text-[11.5px] font-medium bg-white/10 hover:bg-white/18 text-white/85 transition-colors cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Đổi MK
            </button>
            <button
              type="button"
              onClick={() => setLogoutConfirmOpen(true)}
              className="flex items-center justify-center gap-1.5 h-8 px-3 rounded-full text-[11.5px] font-semibold bg-[#EF4444] hover:bg-[#DC2626] text-white shadow-[0_4px_14px_rgba(239,68,68,0.35)] transition-colors cursor-pointer"
              title="Đăng xuất"
            >
              <LogOut className="h-3.5 w-3.5" />
              Thoát
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div
      className={cn(
        'min-h-screen edu-backdrop p-2 sm:p-2.5 lg:p-3 flex gap-2.5',
        reduceMotion && 'reduce-motion'
      )}
    >
      {/* Desktop Floating Spatial Sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 sticky top-3 self-start h-[calc(100vh-1.5rem)] rounded-[28px] spatial-sidebar transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] z-30',
          isDock ? 'w-[82px]' : 'w-[258px]'
        )}
      >
        {renderSidebarBody(isDock)}

        {/* Edge Collapse Pill Button (<) */}
        <button
          type="button"
          onClick={toggleSidebarMode}
          title={isDock ? 'Mở rộng Sidebar (phím [)' : 'Thu gọn thành Dock (phím [)'}
          aria-label={isDock ? 'Mở rộng Sidebar' : 'Thu gọn thành Dock'}
          aria-expanded={!isDock}
          className="group absolute -right-3 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-gradient-to-b from-white to-[#E4EEFB] text-[#0B2545] ring-1 ring-black/10 shadow-[0_4px_14px_rgba(8,28,58,0.25)] backdrop-blur-md flex items-center justify-center cursor-pointer z-40 transition-all duration-200 ease-out hover:scale-110 hover:shadow-[0_6px_20px_rgba(8,28,58,0.32)] active:scale-90 active:from-[#D6E6FA] active:to-white active:shadow-inner focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sys-blue)]"
        >
          <ChevronLeft
            className={cn(
              'h-4 w-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
              isDock ? 'rotate-180 group-active:translate-x-0.5' : 'group-active:-translate-x-0.5'
            )}
          />
        </button>
      </aside>

      {/* Mobile Floating Drawer Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex p-3">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-[272px] h-full rounded-[28px] spatial-sidebar">
            {renderSidebarBody(false)}
          </aside>
        </div>
      )}

      {/* Right Floating Spatial Main Canvas */}
      <div className="flex-1 min-w-0 rounded-[26px] sm:rounded-[30px] spatial-canvas flex flex-col overflow-hidden h-[calc(100vh-1rem)] sm:h-[calc(100vh-1.25rem)] lg:h-[calc(100vh-1.5rem)]">
        {/* Fixed Glass Utility Bar */}
        <header className="shrink-0 z-20 px-3.5 sm:px-5 py-2 flex items-center justify-between gap-3 border-b border-white/30 dark:border-white/10 backdrop-blur-md rounded-b-[26px] sm:rounded-b-[30px]">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden h-8.5 w-8.5 rounded-full bg-white/60 dark:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Mở menu"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>

            {resolvedTitle && (
              <div className="min-w-0">
                <h1 className="text-[16px] sm:text-[18px] font-bold tracking-[-0.02em] leading-tight truncate text-[var(--sys-label)]">
                  {resolvedTitle}
                </h1>
                {resolvedSubtitle && (
                  <p
                    title={resolvedSubtitle}
                    className="text-[11.5px] sm:text-[12px] text-[var(--sys-label-secondary)] leading-snug truncate mt-0.5"
                  >
                    {resolvedSubtitle}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Theme Segmented Pill */}
            <div className="flex items-center rounded-full bg-white/55 dark:bg-white/10 p-0.5 border border-white/60 dark:border-white/14 backdrop-blur-md">
              {(
                [
                  { id: 'light', icon: Sun, label: 'Sáng' },
                  { id: 'dark', icon: Moon, label: 'Tối' },
                  { id: 'system', icon: Monitor, label: 'Hệ thống' },
                ] as { id: ThemeMode; icon: typeof Sun; label: string }[]
              ).map((t) => {
                const Icon = t.icon;
                const active = theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    title={`Giao diện ${t.label}`}
                    className={cn(
                      'h-7 w-7 rounded-full flex items-center justify-center transition-all cursor-pointer',
                      active
                        ? 'bg-[#0B2545] dark:bg-[var(--sys-blue)] text-white shadow-xs'
                        : 'text-[var(--sys-label-secondary)] hover:text-[var(--sys-label)]'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                );
              })}
            </div>

            {/* Notification Popover (EXT-04) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative h-9 w-9 rounded-full bg-white/60 dark:bg-white/10 border border-white/60 dark:border-white/14 hover:bg-white/85 flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Thông báo"
              >
                <Bell className="h-4 w-4 text-[var(--sys-label)]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 min-w-[16px] px-1 rounded-full bg-[var(--sys-red)] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 mt-2 w-[330px] sm:w-[370px] z-50 swift-sheet overflow-hidden animate-swift-sheet">
                    <div className="px-4 py-3 border-b border-[var(--sys-separator)] flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-[14px] font-semibold">Thông báo hệ thống</span>
                        {unreadCount > 0 && <Badge tone="red">{unreadCount} mới</Badge>}
                      </div>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => markAllRead.mutate()}
                          className="text-[12px] font-medium text-[var(--sys-blue)] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Đọc tất cả
                        </button>
                      )}
                    </div>
                    <div className="max-h-[340px] overflow-y-auto divide-y divide-[var(--sys-separator)]">
                      {notifications.length === 0 ? (
                        <div className="py-10 text-center text-[13px] text-[var(--sys-label-tertiary)]">
                          Không có thông báo nào.
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (!n.isRead) markRead.mutate(n.id);
                            }}
                            className={cn(
                              'w-full text-left px-4 py-3 hover:bg-white/50 dark:hover:bg-white/8 transition-colors cursor-pointer',
                              !n.isRead && 'bg-[#1D63DC]/[0.07]'
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-[13px] font-semibold text-[var(--sys-label)]">
                                {n.title}
                              </span>
                              {!n.isRead && (
                                <span className="h-2 w-2 rounded-full bg-[var(--sys-blue)] mt-1.5 shrink-0" />
                              )}
                            </div>
                            <p className="text-[12.5px] text-[var(--sys-label-secondary)] mt-0.5 leading-snug">
                              {n.message}
                            </p>
                            <div className="text-[11px] text-[var(--sys-label-tertiary)] mt-1 tabular-nums">
                              {formatDateTime(n.createdAt)}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Smooth Page Transition Container */}
        <main className="flex-1 overflow-y-auto">
          <div className="p-2.5 sm:p-3 lg:p-3.5 max-w-[1440px] w-full mx-auto">
            <div key={location.pathname} className="animate-page-enter">
              <Outlet />
            </div>
          </div>
        </main>
      </div>

      {/* Spotlight / Command Palette Modal (⌘K) */}
      {cmdOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setCmdOpen(false)}
          />
          <div className="relative z-10 w-full max-w-lg swift-sheet overflow-hidden animate-swift-sheet">
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--sys-separator)]">
              <Search className="h-4.5 w-4.5 text-[var(--sys-blue)] shrink-0" />
              <input
                autoFocus
                placeholder="Đi tới trang chức năng..."
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                className="flex-1 bg-transparent text-[14.5px] text-[var(--sys-label)] placeholder:text-[var(--sys-label-tertiary)] focus:outline-none"
              />
              <kbd className="rounded-md bg-[var(--sys-fill-secondary)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--sys-label-secondary)]">
                ESC
              </kbd>
            </div>
            <div className="max-h-72 overflow-y-auto p-2 space-y-0.5">
              {filteredCmdItems.length === 0 ? (
                <div className="py-8 text-center text-[13px] text-[var(--sys-label-tertiary)]">
                  Không tìm thấy chức năng phù hợp.
                </div>
              ) : (
                filteredCmdItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.to}
                      type="button"
                      onClick={() => {
                        navigate(item.to);
                        setCmdOpen(false);
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl hover:bg-[var(--sys-blue)] hover:text-white text-left transition-colors cursor-pointer group"
                    >
                      <span className="flex items-center gap-3 text-[13.5px] font-medium">
                        <Icon className="h-4 w-4 opacity-80" />
                        {item.label}
                      </span>
                      <span className="text-[11.5px] opacity-60 group-hover:opacity-90">
                        {item.group}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      <ChangePasswordDialog open={changePwdOpen} onClose={() => setChangePwdOpen(false)} />

      <ConfirmSheet
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={handleLogout}
        destructive
        confirmLabel="Đăng xuất"
        title="Xác nhận đăng xuất"
        description="Bạn có chắc muốn thoát khỏi phiên đăng nhập hiện tại? Bạn sẽ cần đăng nhập lại để tiếp tục sử dụng hệ thống."
      />
    </div>
  );
}
