import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  AlertTriangle,
  Banknote,
  TrendingUp,
  Phone,
  Mail,
  Award,
  Users,
  ArrowUpRight,
  ArrowLeftRight,
  Clock,
  Receipt,
  Library,
  Settings,
  Calendar,
} from 'lucide-react';
import { useDashboardStats } from '@/features/reports/reportsModule';
import { useAuthStore } from '@/shared/stores/useAuthStore';
import { useUiStore } from '@/shared/stores/useUiStore';
import { usePageHeader } from '@/shared/hooks/usePageHeader';
import { ROUTES } from '@/shared/constants/routes';
import { SegmentedControl } from '@/shared/components/ui/SegmentedControl';
import { Badge } from '@/shared/components/ui/Badge';
import { ErrorFallback } from '@/shared/components/common/ErrorFallback';
import { Skeleton } from '@/shared/components/ui/Controls';
import { formatCurrency } from '@/shared/utils/formatCurrency';
import { formatDate } from '@/shared/utils/formatDate';

function Sparkline({
  points,
  stroke,
  dotFill,
}: {
  points: number[];
  stroke: string;
  dotFill: string;
}) {
  const max = Math.max(...points);
  const min = Math.min(...points);
  const span = Math.max(1, max - min);
  const coords = points.map((p, i) => {
    const x = (i / Math.max(1, points.length - 1)) * 78 + 3;
    const y = 25 - ((p - min) / span) * 19;
    return [x, y] as const;
  });
  const d = coords.map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'} ${x} ${y}`).join(' ');
  const last = coords[coords.length - 1];

  return (
    <svg width="84" height="30" viewBox="0 0 84 30" className="shrink-0 overflow-visible">
      <path
        d={d}
        fill="none"
        stroke={stroke}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        strokeDasharray={1}
        className="animate-sparkline-draw"
      />
      {last && <circle cx={last[0]} cy={last[1]} r="3.2" fill={dotFill} stroke="white" strokeWidth="1.4" />}
    </svg>
  );
}

/** Animates a number from its current value to `target` with an ease-out curve. */
function useCountUp(target: number, duration = 900): number {
  const reduceMotion = useUiStore((s) => s.reduceMotion);
  const [value, setValue] = React.useState(0);
  const currentRef = React.useRef(0);

  React.useEffect(() => {
    if (reduceMotion) {
      currentRef.current = target;
      setValue(target);
      return;
    }
    const from = currentRef.current;
    if (from === target) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + (target - from) * eased;
      currentRef.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, reduceMotion]);

  return value;
}

function AnimatedNumber({
  value,
  format,
  duration,
}: {
  value: number;
  format?: (v: number) => string;
  duration?: number;
}) {
  const animated = useCountUp(value, duration);
  return <>{format ? format(animated) : Math.round(animated).toLocaleString('vi-VN')}</>;
}

/** Flips to true shortly after mount so CSS transitions animate the first render. */
function useMounted(delay = 0): boolean {
  const reduceMotion = useUiStore((s) => s.reduceMotion);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    if (reduceMotion) {
      setMounted(true);
      return;
    }
    const id = window.setTimeout(() => setMounted(true), delay);
    return () => window.clearTimeout(id);
  }, [delay, reduceMotion]);

  return mounted;
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Chào buổi sáng';
  if (h < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

export function DashboardPage() {
  const [range, setRange] = React.useState<'7d' | '30d' | '12m'>('30d');
  const { data, isLoading, isError, error, refetch } = useDashboardStats(range);
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();

  const greetingTitle = `${getGreeting()}, ${user?.fullName ?? 'LibHub'}`;

  usePageHeader(
    greetingTitle,
    'Tổng quan vận hành, lưu thông sách và chỉ số thư viện theo thời gian thực.'
  );

  const maxTrend = Math.max(
    1,
    ...(data?.monthlyTrend.map((m) => Math.max(m.loans, m.returns)) ?? [1])
  );

  const onTimeRate = data
    ? Math.max(0, Math.min(100, Math.round(100 - (data.overdueCount / Math.max(1, data.activeLoans)) * 100)))
    : 94;

  // Entrance animations: figures count up, charts/bars grow in
  const ringRate = useCountUp(data ? onTimeRate : 0, 1200);
  const barsRevealed = useMounted(60);
  const donutRevealed = useMounted(140);
  const topRevealed = useMounted(80);

  if (isError) {
    return <ErrorFallback error={error} onRetry={refetch} />;
  }

  const today = new Date();
  const weekDays = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    return {
      dayNum: d.getDate(),
      label: ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][d.getDay()],
      isToday: i === 0,
    };
  });

  const quickActions = [
    {
      title: 'Lập phiếu mượn',
      sub: 'Quét QR 60s',
      icon: ArrowLeftRight,
      to: ROUTES.CIRCULATION,
    },
    {
      title: 'Danh mục sách',
      sub: (
        <>
          <AnimatedNumber value={data?.totalBooks ?? 0} /> đầu sách
        </>
      ),
      icon: BookOpen,
      to: ROUTES.CATALOG,
    },
    {
      title: 'Quản lý kho',
      sub: 'Bản sao & ISBN',
      icon: Library,
      to: ROUTES.BOOKS_ADMIN,
    },
    {
      title: 'Bạn đọc & Thẻ',
      sub: (
        <>
          <AnimatedNumber value={data?.totalReaders ?? 0} /> hồ sơ
        </>
      ),
      icon: Users,
      to: ROUTES.READERS_ADMIN,
    },
    {
      title: 'Hàng chờ 48h',
      sub: 'Điều phối FIFO',
      icon: Clock,
      to: ROUTES.RESERVATIONS_ADMIN,
    },
    {
      title: 'Thu tiền phạt',
      sub: <AnimatedNumber value={data?.totalFinesUnpaid ?? 0} format={formatCurrency} />,
      icon: Receipt,
      to: ROUTES.FINES_ADMIN,
    },
  ];

  const donutColors = ['#1D63DC', '#0EA5E9', '#4F46E5', '#10B981'];
  const totalPredicted = Math.max(
    1,
    ...(data?.categoryForecast ? [data.categoryForecast.reduce((s, c) => s + c.predictedNextMonth, 0)] : [1])
  );

  return (
    <div className="space-y-3">
      {isLoading || !data ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <Skeleton className="lg:col-span-8 h-60 rounded-[24px]" />
            <Skeleton className="lg:col-span-4 h-60 rounded-[24px]" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-32 rounded-[22px]" />
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Hero Card + Weekly Library Schedule */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-8 hero-edu-card rounded-[24px] p-5 sm:p-6 text-white flex flex-col sm:flex-row items-center justify-between gap-4 light-sweep relative overflow-hidden">
              <div className="space-y-3 max-w-lg z-10">
                <div className="inline-flex items-center gap-2 rounded-full bg-white/15 border border-white/20 px-3 py-1 text-[12px] font-medium">
                  <span className="h-2 w-2 rounded-full bg-[#34D399]" />
                  <span>Hệ thống Lưu thông Học thuật • QT01–QT11</span>
                </div>

                <h2 className="text-[26px] sm:text-[31px] font-bold leading-[1.16] tracking-[-0.02em]">
                  Vận hành thư viện <em className="font-serif italic font-normal text-[#93C5FD]">thông minh</em> &amp; chính xác
                </h2>

                <p className="text-[13.5px] text-white/80 leading-relaxed">
                  <AnimatedNumber value={onTimeRate} />% sách đang lưu thông đúng hạn trả. Hệ thống tự động kiểm tra thẻ QR
                  động 60s, hàng chờ đặt trước FIFO và tính phạt theo thời gian thực.
                </p>

                <div className="flex items-center gap-6 pt-1">
                  <div>
                    <div className="text-[22px] font-bold tabular-nums">
                      <AnimatedNumber value={data.activeLoans} />
                    </div>
                    <div className="text-[11.5px] text-white/70">Đang cho mượn</div>
                  </div>
                  <div className="h-8 w-px bg-white/20" />
                  <div>
                    <div className="text-[22px] font-bold tabular-nums">
                      <AnimatedNumber value={data.totalBooks} />
                    </div>
                    <div className="text-[11.5px] text-white/70">Đầu sách quản lý</div>
                  </div>
                  <div className="h-8 w-px bg-white/20" />
                  <div>
                    <div className="text-[22px] font-bold tabular-nums">
                      <AnimatedNumber value={onTimeRate} />%
                    </div>
                    <div className="text-[11.5px] text-white/70">Đúng hạn</div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => navigate(user?.role === 'Librarian' ? ROUTES.CIRCULATION : ROUTES.BOOKS_ADMIN)}
                    className="h-9.5 px-4.5 rounded-full bg-white text-[#0B2545] text-[13px] font-semibold inline-flex items-center gap-1.5 hover:brightness-95 transition-all cursor-pointer shadow-md"
                  >
                    {user?.role === 'Librarian' ? 'Mở Quầy Mượn / Trả' : 'Quản lý Đầu sách'}
                    <ArrowUpRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(ROUTES.READERS_ADMIN)}
                    className="h-9.5 px-4 rounded-full bg-white/12 hover:bg-white/20 border border-white/25 text-white text-[13px] font-medium transition-all cursor-pointer"
                  >
                    Hồ sơ Bạn đọc
                  </button>
                </div>
              </div>

              {/* Circular Ring Progress */}
              <div className="relative h-36 w-36 shrink-0 flex items-center justify-center">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
                  <circle
                    cx="60"
                    cy="60"
                    r="50"
                    fill="none"
                    stroke="rgba(255,255,255,0.2)"
                    strokeWidth="10"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="50"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={314}
                    strokeDashoffset={314 - (314 * ringRate) / 100}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[26px] font-bold tabular-nums leading-none">
                    {Math.round(ringRate)}%
                  </span>
                  <span className="text-[11px] text-white/75 mt-1">đúng hạn</span>
                </div>
              </div>
            </div>

            {/* Right Schedule / Library Week Glass Card */}
            <div className="lg:col-span-4 swift-card p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-[36px] font-bold tabular-nums leading-none text-[#1D63DC] dark:text-[#60A5FA]">
                    {String(today.getDate()).padStart(2, '0')}
                  </span>
                  <div>
                    <div className="text-[14px] font-semibold capitalize">
                      {new Intl.DateTimeFormat('vi-VN', { weekday: 'long' }).format(today)}
                    </div>
                    <div className="text-[12px] text-[var(--sys-label-secondary)]">
                      Tháng {today.getMonth() + 1}/{today.getFullYear()} • Lịch nhắc hạn
                    </div>
                  </div>
                </div>
                <span className="h-8 w-8 rounded-full bg-white/60 dark:bg-white/10 flex items-center justify-center text-[var(--sys-label-secondary)]">
                  <Calendar className="h-4 w-4" />
                </span>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center">
                {weekDays.map((wd) => (
                  <div
                    key={wd.dayNum}
                    className={`rounded-xl py-1.5 text-[11.5px] font-medium tabular-nums ${
                      wd.isToday
                        ? 'bg-[#1D63DC] text-white shadow-sm font-bold'
                        : 'text-[var(--sys-label-secondary)]'
                    }`}
                  >
                    <div className="text-[10px] opacity-75">{wd.label}</div>
                    <div>{wd.dayNum}</div>
                  </div>
                ))}
              </div>

              <SegmentedControl
                fullWidth
                value={range}
                onChange={setRange}
                options={[
                  { value: '7d', label: '7 ngày' },
                  { value: '30d', label: '30 ngày' },
                  { value: '12m', label: '12 tháng' },
                ]}
              />

              <div className="space-y-1.5">
                <div className="rounded-xl bg-white/55 dark:bg-white/8 px-3 py-2 flex items-center justify-between gap-2 text-[12.5px]">
                  <div className="truncate">
                    <span className="font-semibold">Quá hạn cần xử lý:</span>{' '}
                    <span className="text-[var(--sys-label-secondary)]">
                      <AnimatedNumber value={data.overdueCount} /> cuốn
                    </span>
                  </div>
                  <Badge tone="red">Hôm nay</Badge>
                </div>
                <div className="rounded-xl bg-white/55 dark:bg-white/8 px-3 py-2 flex items-center justify-between gap-2 text-[12.5px]">
                  <div className="truncate">
                    <span className="font-semibold">Giữ sách 48h (QT08):</span>{' '}
                    <span className="text-[var(--sys-label-secondary)]">Tự động quét FIFO</span>
                  </div>
                  <Badge tone="blue">Cron</Badge>
                </div>
              </div>
            </div>
          </div>

          {/* 4 KPI Cards with Sparklines */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <div className="swift-card swift-card-interactive light-sweep p-4 flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between">
                <span className="h-9 w-9 rounded-full bg-white/75 dark:bg-white/12 flex items-center justify-center text-[var(--sys-blue)] shadow-xs">
                  <BookOpen className="h-4.5 w-4.5" />
                </span>
                <Badge tone="green">↗ +12%</Badge>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div>
                  <div className="text-[30px] font-bold tabular-nums leading-none">
                    <AnimatedNumber value={data.activeLoans} />
                  </div>
                  <div className="text-[13px] font-medium mt-2">Đang được mượn</div>
                  <div className="text-[11.5px] text-[var(--sys-label-tertiary)]">
                    Trên <AnimatedNumber value={data.totalBooks} /> đầu sách
                  </div>
                </div>
                <Sparkline points={[12, 16, 15, 22, 24, 21, data.activeLoans]} stroke="#1D63DC" dotFill="#1D63DC" />
              </div>
            </div>

            <div className="swift-card swift-card-interactive light-sweep p-4 flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between">
                <span className="h-9 w-9 rounded-full bg-white/75 dark:bg-white/12 flex items-center justify-center text-[var(--sys-red)] shadow-xs">
                  <AlertTriangle className="h-4.5 w-4.5" />
                </span>
                <Badge tone={data.overdueCount > 0 ? 'red' : 'green'}>
                  {data.overdueCount > 0 ? 'Cần nhắc' : 'Ổn định'}
                </Badge>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div>
                  <div className="text-[30px] font-bold tabular-nums leading-none text-[var(--sys-red)]">
                    <AnimatedNumber value={data.overdueCount} />
                  </div>
                  <div className="text-[13px] font-medium mt-2">Sách quá hạn</div>
                  <div className="text-[11.5px] text-[var(--sys-label-tertiary)]">
                    Nhắc tự động EXT-04
                  </div>
                </div>
                <Sparkline points={[5, 4, 6, 3, 2, 2, data.overdueCount]} stroke="#EF4444" dotFill="#EF4444" />
              </div>
            </div>

            {/* Featured Deep Education Blue KPI Card */}
            <div className="hero-edu-card swift-card-interactive light-sweep rounded-[22px] p-4 text-white flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between">
                <span className="h-9 w-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center">
                  <Banknote className="h-4.5 w-4.5 text-white" />
                </span>
                <span className="rounded-full bg-white text-[#0B3B6E] px-2.5 py-0.5 text-[11.5px] font-bold">
                  Doanh thu phạt
                </span>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[24px] font-bold tabular-nums leading-none truncate">
                    <AnimatedNumber value={data.totalFinesCollected} format={formatCurrency} />
                  </div>
                  <div className="text-[13px] font-medium text-white/90 mt-2">Đã thu tại quầy</div>
                  <div className="text-[11.5px] text-white/70 tabular-nums">
                    Còn nợ: <AnimatedNumber value={data.totalFinesUnpaid} format={formatCurrency} />
                  </div>
                </div>
                <Sparkline points={[10, 28, 18, 35, 30, 44, 48]} stroke="#FFFFFF" dotFill="#38BDF8" />
              </div>
            </div>

            <div className="swift-card swift-card-interactive light-sweep p-4 flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between">
                <span className="h-9 w-9 rounded-full bg-white/75 dark:bg-white/12 flex items-center justify-center text-[var(--sys-teal)] shadow-xs">
                  <Users className="h-4.5 w-4.5" />
                </span>
                <Badge tone="blue">QR HMAC</Badge>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div>
                  <div className="text-[30px] font-bold tabular-nums leading-none">
                    <AnimatedNumber value={data.totalReaders} />
                  </div>
                  <div className="text-[13px] font-medium mt-2">Bạn đọc hoạt động</div>
                  <div className="text-[11.5px] text-[var(--sys-label-tertiary)]">
                    Thẻ điện tử 60s
                  </div>
                </div>
                <Sparkline points={[20, 24, 28, 30, 32, 34, data.totalReaders + 30]} stroke="#0EA5E9" dotFill="#0EA5E9" />
              </div>
            </div>
          </div>

          {/* Quick Actions Horizontal Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2">
            {quickActions.map((qa) => {
              const Icon = qa.icon;
              return (
                <button
                  key={qa.title}
                  type="button"
                  onClick={() => navigate(qa.to)}
                  className="swift-card swift-card-interactive light-sweep px-3.5 py-2.5 flex items-center gap-2.5 text-left cursor-pointer"
                >
                  <span className="h-8 w-8 rounded-full bg-white/75 dark:bg-white/12 flex items-center justify-center text-[var(--sys-blue)] shrink-0">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-semibold truncate">{qa.title}</div>
                    <div className="text-[11px] text-[var(--sys-label-secondary)] truncate">
                      {qa.sub}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Striped Bar Chart + Donut Forecast Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-7 swift-card p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-[16px] font-semibold">Lưu thông Mượn &amp; Trả sách</h2>
                  <p className="text-[12.5px] text-[var(--sys-label-secondary)]">
                    Thống kê 6 kỳ gần nhất (chỉ số lượt mượn &amp; hoàn trả)
                  </p>
                </div>
                <div className="flex items-center gap-4 text-[12px]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" /> Lượt mượn
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#0B2545] dark:bg-[#38BDF8]" /> Đã trả
                  </span>
                </div>
              </div>

              <div className="h-52 flex items-end justify-between gap-3 sm:gap-5 pt-4 px-2">
                {data.monthlyTrend.map((m, idx) => (
                  <div key={m.month} className="flex-1 flex flex-col items-center gap-2 h-full">
                    <div className="flex-1 w-full flex flex-col justify-end items-center gap-1">
                      <div
                        className="w-8 sm:w-10 rounded-xl bar-striped-blue origin-bottom transition-[transform,height] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        style={{
                          height: `${Math.max(12, ((m.loans - m.returns * 0.4) / maxTrend) * 85)}%`,
                          transform: barsRevealed ? 'scaleY(1)' : 'scaleY(0)',
                          transitionDelay: `${idx * 55}ms`,
                        }}
                        title={`Mượn: ${m.loans}`}
                      />
                      <div
                        className="w-8 sm:w-10 rounded-xl bg-[#0B2545] dark:bg-[#38BDF8] origin-bottom transition-[transform,height] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        style={{
                          height: `${Math.max(12, ((m.returns * 0.45) / maxTrend) * 85)}%`,
                          transform: barsRevealed ? 'scaleY(1)' : 'scaleY(0)',
                          transitionDelay: `${idx * 55 + 40}ms`,
                        }}
                        title={`Trả: ${m.returns}`}
                      />
                    </div>
                    <span className="text-[12px] font-medium text-[var(--sys-label-secondary)] tabular-nums">
                      {m.month}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Donut + Demand Forecast EXT-03 */}
            <div className="lg:col-span-5 swift-card p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[16px] font-semibold flex items-center gap-2">
                    <TrendingUp className="h-4.5 w-4.5 text-[var(--sys-blue)]" />
                    Dự báo Nhu cầu (EXT-03)
                  </h2>
                  <p className="text-[12.5px] text-[var(--sys-label-secondary)]">
                    Moving Average đề xuất bổ sung theo thể loại
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(ROUTES.SETTINGS)}
                  className="h-8 w-8 rounded-full bg-white/60 dark:bg-white/10 flex items-center justify-center text-[var(--sys-label-secondary)] hover:text-[var(--sys-label)] cursor-pointer"
                  title="Cấu hình tham số"
                >
                  <Settings className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-5">
                <div className="relative h-28 w-28 shrink-0 flex items-center justify-center">
                  <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
                    {data.categoryForecast.reduce(
                      (acc, item, idx) => {
                        const pct = (item.predictedNextMonth / totalPredicted) * 251.2;
                        const el = (
                          <circle
                            key={item.categoryName}
                            cx="50"
                            cy="50"
                            r="40"
                            fill="none"
                            stroke={donutColors[idx % donutColors.length]}
                            strokeWidth="12"
                            strokeDasharray={`${donutRevealed ? Math.max(6, pct - 4) : 0} 251.2`}
                            strokeDashoffset={-acc.offset}
                            className="transition-[stroke-dasharray] duration-1000 ease-out"
                            style={{ transitionDelay: `${idx * 120}ms` }}
                          />
                        );
                        return { offset: acc.offset + pct, els: [...acc.els, el] };
                      },
                      { offset: 0, els: [] as React.ReactNode[] }
                    ).els}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[18px] font-bold tabular-nums leading-none">
                      <AnimatedNumber value={totalPredicted} />
                    </span>
                    <span className="text-[10px] text-[var(--sys-label-secondary)]">dự báo</span>
                  </div>
                </div>

                <div className="flex-1 space-y-2 min-w-0">
                  {data.categoryForecast.map((f, idx) => (
                    <div
                      key={f.categoryName}
                      className="flex items-center justify-between gap-2 text-[12.5px]"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: donutColors[idx % donutColors.length] }}
                        />
                        <span className="truncate font-medium">{f.categoryName}</span>
                      </span>
                      {f.recommendedPurchase > 0 ? (
                        <Badge tone="orange">+{f.recommendedPurchase}</Badge>
                      ) : (
                        <Badge tone="green">Đủ</Badge>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Horizontal Progress Bars (Top Books) + Top Readers */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="swift-card p-4 sm:p-5 space-y-3">
              <h2 className="text-[16px] font-semibold flex items-center gap-2">
                <Award className="h-4.5 w-4.5 text-[var(--sys-orange)]" />
                Top Đầu sách được mượn nhiều nhất
              </h2>
              <div className="space-y-3">
                {data.topBooks.map((b, idx) => {
                  const maxB = Math.max(1, data.topBooks[0]?.borrowCount ?? 1);
                  const pct = Math.round((b.borrowCount / maxB) * 100);
                  return (
                    <div key={b.bookId} className="space-y-1.5">
                      <div className="flex items-center justify-between text-[13px] gap-2">
                        <span className="font-medium truncate">
                          {idx + 1}. {b.title}
                        </span>
                        <span className="font-semibold tabular-nums shrink-0 text-[var(--sys-blue)]">
                          <AnimatedNumber value={b.borrowCount} /> lượt
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-white/50 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#0B3B6E] to-[#38BDF8] transition-[width] duration-700 ease-out"
                          style={{
                            width: topRevealed ? `${pct}%` : '0%',
                            transitionDelay: `${idx * 70}ms`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="swift-card p-4 sm:p-5 space-y-2.5">
              <h2 className="text-[16px] font-semibold flex items-center gap-2">
                <Users className="h-4.5 w-4.5 text-[var(--sys-green)]" />
                Top Bạn đọc tích cực
              </h2>
              <div className="space-y-2">
                {data.topReaders.map((r, idx) => (
                  <div
                    key={r.readerId}
                    className="rounded-2xl bg-white/55 dark:bg-white/8 px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="h-7 w-7 rounded-full bg-[#1D63DC]/14 text-[var(--sys-blue)] text-[12px] font-bold flex items-center justify-center tabular-nums">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-medium text-[13.5px] truncate">{r.fullName}</div>
                        <div className="text-[11.5px] font-mono text-[var(--sys-label-secondary)]">
                          {r.studentCode}
                        </div>
                      </div>
                    </div>
                    <Badge tone="green">
                      <AnimatedNumber value={r.borrowCount} /> cuốn
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Overdue Capsule List */}
          <div className="swift-card p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold">
                Danh sách Sách Quá hạn &amp; Liên hệ Bạn đọc
              </h2>
              <Badge tone="red">{data.overdueItems.length} cuốn quá hạn</Badge>
            </div>

            {data.overdueItems.length === 0 ? (
              <div className="py-8 text-center text-[13px] text-[var(--sys-label-tertiary)]">
                Không có sách nào đang quá hạn.
              </div>
            ) : (
              <div className="space-y-2">
                {data.overdueItems.map((item) => (
                  <div
                    key={item.loanItemId}
                    className="rounded-2xl bg-white/60 dark:bg-white/8 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-white/50 dark:border-white/10"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[14px] truncate">{item.bookTitle}</div>
                      <div className="text-[12px] text-[var(--sys-label-secondary)] flex flex-wrap gap-3 mt-0.5">
                        <span className="font-mono">{item.copyCode}</span>
                        <span>• {item.readerName}</span>
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" /> {item.phone}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3 w-3" /> {item.email}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 tabular-nums">
                      <div className="text-right">
                        <div className="text-[12px] text-[var(--sys-label-secondary)]">
                          Hạn {formatDate(item.dueDate)}
                        </div>
                        <Badge tone="red">Trễ {item.overdueDays} ngày</Badge>
                      </div>
                      <div className="text-[15px] font-bold text-[var(--sys-red)] min-w-[90px] text-right">
                        {formatCurrency(item.estimatedFine)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
