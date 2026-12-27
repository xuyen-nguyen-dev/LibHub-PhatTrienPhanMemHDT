import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  GraduationCap,
  Hash,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react';
import {
  loginFormSchema,
  registerFormSchema,
  type LoginFormValues,
  type RegisterFormValues,
} from '@/features/auth/schemas/authSchema';
import { useLoginMutation, useRegisterMutation } from '@/features/auth/hooks/useAuthMutations';
import { useUiStore } from '@/shared/stores/useUiStore';
import { Input } from '@/shared/components/ui/Input';
import { ROUTES } from '@/shared/constants/routes';
import { cn } from '@/shared/utils/cn';

/** Dust motes drifting through the lamp light. */
const DUST = [
  { x: -196, y: 300, s: 3, t: 18, d: 0 },
  { x: -148, y: 210, s: 2, t: 15, d: 2.4 },
  { x: -104, y: 358, s: 4, t: 21, d: 5.1 },
  { x: -66, y: 258, s: 2, t: 14, d: 3.2 },
  { x: -22, y: 330, s: 3, t: 19, d: 7.4 },
  { x: 18, y: 236, s: 2, t: 16, d: 4.6 },
  { x: 58, y: 372, s: 3, t: 22, d: 1.8 },
  { x: 96, y: 288, s: 2, t: 17, d: 8.2 },
  { x: 136, y: 340, s: 3, t: 20, d: 6.3 },
  { x: 176, y: 250, s: 2, t: 15, d: 9.1 },
  { x: 206, y: 312, s: 4, t: 23, d: 3.7 },
  { x: -174, y: 150, s: 2, t: 19, d: 6.9 },
  { x: -36, y: 176, s: 2, t: 16, d: 10.4 },
  { x: 74, y: 166, s: 3, t: 18, d: 2.9 },
  { x: 154, y: 188, s: 2, t: 14, d: 5.8 },
  { x: 214, y: 160, s: 2, t: 20, d: 7.7 },
];

const DEMO_ACCOUNTS = [
  { label: 'Quản trị', username: 'admin', password: 'Admin@123' },
  { label: 'Thủ thư', username: 'librarian', password: 'Lib@12345' },
  { label: 'Bạn đọc', username: 'sv2026001', password: 'Reader@123' },
] as const;

export function LoginPage() {
  const navigate = useNavigate();
  const loginMutation = useLoginMutation();
  const registerMutation = useRegisterMutation();
  const { apiMode, setApiMode } = useUiStore();
  const reduceMotionSetting = useUiStore((s) => s.reduceMotion);
  const [systemReduceMotion] = React.useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  );
  const reduceMotion = reduceMotionSetting || systemReduceMotion;

  const [lamp, setLamp] = React.useState<'on' | 'off'>('off');
  const [igniting, setIgniting] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);
  // The reader registration form swaps in over the login form.
  const [authMode, setAuthMode] = React.useState<'login' | 'register'>('login');

  const ignitionTimer = React.useRef<number | null>(null);
  const lampLightRef = React.useRef<HTMLDivElement | null>(null);
  const lampBulbRef = React.useRef<HTMLSpanElement | null>(null);
  const pulseAnims = React.useRef<Animation[]>([]);
  const lastPulseAt = React.useRef(0);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { username: '', password: '' },
  });

  // Reader registration lives in the same card, so it can replace the login form.
  const {
    register: registerReader,
    handleSubmit: handleRegisterSubmit,
    formState: { errors: registerErrors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
  });

  // Returning from the taller registration form should not leave the page scrolled.
  React.useEffect(() => {
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  }, [authMode, reduceMotion]);

  const igniteLamp = React.useCallback(() => {
    setLamp('on');
    setIgniting(true);
    if (ignitionTimer.current) window.clearTimeout(ignitionTimer.current);
    ignitionTimer.current = window.setTimeout(() => setIgniting(false), 1300);
  }, []);

  // The lamp starts dark and lights up when the visitor interacts (typing,
  // focusing the form, or pulling the cord).
  React.useEffect(
    () => () => {
      if (ignitionTimer.current) window.clearTimeout(ignitionTimer.current);
    },
    []
  );

  const pulseLamp = React.useCallback(() => {
    if (reduceMotion) return;
    const now = performance.now();
    if (now - lastPulseAt.current < 260) return;
    lastPulseAt.current = now;
    const light = lampLightRef.current;
    const bulb = lampBulbRef.current;
    if (!light || !bulb) return;
    const easing = 'cubic-bezier(0.4, 0, 0.2, 1)';
    // Drop a running pulse so a new interaction restarts it cleanly.
    pulseAnims.current.forEach((a) => a.cancel());
    // A gentle dip in brightness, then back to full — no flicker.
    pulseAnims.current = [
      light.animate(
        [
          { opacity: 1, offset: 0 },
          { opacity: 0.76, offset: 0.22 },
          { opacity: 0.92, offset: 0.58 },
          { opacity: 1, offset: 1 },
        ],
        { duration: 760, easing }
      ),
      bulb.animate(
        [
          { filter: 'brightness(1)', offset: 0 },
          { filter: 'brightness(0.66)', offset: 0.22 },
          { filter: 'brightness(1.06)', offset: 0.6 },
          { filter: 'brightness(1)', offset: 1 },
        ],
        { duration: 760, easing }
      ),
    ];
  }, [reduceMotion]);

  const stopPulse = React.useCallback(() => {
    pulseAnims.current.forEach((a) => a.cancel());
    pulseAnims.current = [];
  }, []);

  const wakeLamp = React.useCallback(() => {
    if (lamp === 'off') {
      // Bring the light back smoothly (the CSS transition does the fade).
      setLamp('on');
      return;
    }
    pulseLamp();
  }, [lamp, pulseLamp]);

  const toggleLamp = () => {
    if (lamp === 'on') {
      stopPulse();
      setIgniting(false);
      setLamp('off');
    } else {
      stopPulse();
      igniteLamp();
    }
  };

  // ---------- Pull-cord lamp switch ----------
  // The bead hangs on a soft cord and is simulated with a tiny spring so it
  // can be dragged up/down (and sideways) and swings back into place.
  const [pulling, setPulling] = React.useState(false);
  const suppressClickUntil = React.useRef(0);
  const ropePathRef = React.useRef<SVGPathElement | null>(null);
  const ropeGradientRef = React.useRef<SVGLinearGradientElement | null>(null);
  const handleRef = React.useRef<HTMLSpanElement | null>(null);

  const cord = React.useRef({
    x: 0,
    y: 0,
    px: 0,
    py: 0,
    vx: 0,
    vy: 0,
    tx: 0,
    ty: 0,
    base: 96,
    restX: 0,
    restY: 0,
    active: false,
    raf: 0,
    last: 0,
    moved: false,
    armed: true,
    startX: 0,
    startY: 0,
    grabX: 0,
    grabY: 0,
  });

  const paintCord = React.useCallback(() => {
    const c = cord.current;
    const endY = Math.max(24, c.base + c.y + 6);
    const endX = 110 + c.x;
    const d = `M 110 0 C ${(110 + c.x * 0.1).toFixed(2)} ${(endY * 0.32).toFixed(
      2
    )}, ${(110 + c.x * 0.6).toFixed(2)} ${(endY * 0.66).toFixed(2)}, ${endX.toFixed(
      2
    )} ${endY.toFixed(2)}`;
    ropePathRef.current?.setAttribute('d', d);
    ropeGradientRef.current?.setAttribute('y2', endY.toFixed(1));
    if (handleRef.current) {
      handleRef.current.style.transform = `translate3d(${c.x.toFixed(
        2
      )}px, ${c.y.toFixed(2)}px, 0)`;
    }
  }, []);

  const runCord = React.useCallback(() => {
    const c = cord.current;
    if (c.raf) return;
    c.last = performance.now();
    const tick = (now: number) => {
      const s = cord.current;
      const dt = Math.min(2.5, Math.max(0.4, (now - s.last) / 16.667));
      s.last = now;
      if (s.active) {
        // Follow the pointer with a little weight.
        const follow = 1 - Math.pow(0.64, dt);
        s.x += (s.tx - s.x) * follow;
        s.y += (s.ty - s.y) * follow;
        s.vx = (s.x - s.px) / dt;
        s.vy = (s.y - s.py) / dt;
      } else {
        // Underdamped spring back to rest, so the cord keeps swinging.
        // Sub-step so the motion stays the same at low frame rates.
        const steps = Math.max(1, Math.ceil(dt));
        const h = dt / steps;
        const damp = Math.pow(0.78, h);
        for (let i = 0; i < steps; i++) {
          s.vx += -s.x * 0.3 * h;
          s.vy += -s.y * 0.3 * h;
          s.vx *= damp;
          s.vy *= damp;
          s.x += s.vx * h;
          s.y += s.vy * h;
        }
      }
      s.px = s.x;
      s.py = s.y;
      paintCord();
      const settled =
        !s.active &&
        Math.abs(s.x) < 0.12 &&
        Math.abs(s.y) < 0.12 &&
        Math.abs(s.vx) < 0.12 &&
        Math.abs(s.vy) < 0.12;
      if (settled) {
        s.x = 0;
        s.y = 0;
        s.vx = 0;
        s.vy = 0;
        s.px = 0;
        s.py = 0;
        paintCord();
        s.raf = 0;
        return;
      }
      s.raf = requestAnimationFrame(tick);
    };
    c.raf = requestAnimationFrame(tick);
  }, [paintCord]);

  const measureCord = React.useCallback(() => {
    const c = cord.current;
    const el = handleRef.current;
    if (!el) return;
    const top = parseFloat(getComputedStyle(el).top);
    if (Number.isFinite(top) && top > 0) c.base = top;
    paintCord();
  }, [paintCord]);

  React.useEffect(() => {
    measureCord();
    const onResize = () => measureCord();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (cord.current.raf) cancelAnimationFrame(cord.current.raf);
    };
  }, [measureCord]);

  const startPull = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const c = cord.current;
    const btn = e.currentTarget.getBoundingClientRect();
    const base =
      parseFloat(getComputedStyle(e.currentTarget).getPropertyValue('--pullchain-base')) ||
      c.base;
    c.base = base;
    c.restX = btn.left + btn.width / 2;
    c.restY = btn.top + base + 13.5;
    c.grabX = c.restX + c.x - e.clientX;
    c.grabY = c.restY + c.y - e.clientY;
    c.startX = e.clientX;
    c.startY = e.clientY;
    c.moved = false;
    c.armed = c.y < 12;
    c.active = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    setPulling(true);
    if (reduceMotion) {
      c.x = 0;
      c.y = 0;
      paintCord();
    } else {
      runCord();
    }
  };

  const movePull = (e: React.PointerEvent<HTMLButtonElement>) => {
    const c = cord.current;
    if (!c.active) return;
    const targetX = e.clientX + c.grabX - c.restX;
    const targetY = e.clientY + c.grabY - c.restY;
    c.tx = Math.max(-84, Math.min(84, targetX));
    c.ty = Math.max(-72, Math.min(132, targetY));
    if (Math.hypot(e.clientX - c.startX, e.clientY - c.startY) > 7) c.moved = true;
    // Re-arm when the bead comes back up, so the switch can be pumped.
    if (c.ty <= 10) c.armed = true;
    if (c.armed && c.ty >= 34) {
      c.armed = false;
      toggleLamp();
    }
    if (reduceMotion) {
      c.x = c.tx;
      c.y = c.ty;
      paintCord();
    }
  };

  const endPull = (e: React.PointerEvent<HTMLButtonElement>) => {
    const c = cord.current;
    if (!c.active) return;
    c.active = false;
    c.tx = 0;
    c.ty = 0;
    setPulling(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (c.moved) {
      // A drag should not also fire the click handler.
      suppressClickUntil.current = performance.now() + 400;
    }
    if (reduceMotion) {
      c.x = 0;
      c.y = 0;
      c.vx = 0;
      c.vy = 0;
      paintCord();
    }
  };

  const cancelPull = (e: React.PointerEvent<HTMLButtonElement>) => {
    const c = cord.current;
    if (!c.active) return;
    c.active = false;
    c.tx = 0;
    c.ty = 0;
    setPulling(false);
    suppressClickUntil.current = performance.now() + 400;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (reduceMotion) {
      c.x = 0;
      c.y = 0;
      c.vx = 0;
      c.vy = 0;
      paintCord();
    }
  };

  const clickPull = () => {
    // Ignore the click that follows a drag; honour taps and keyboard.
    if (performance.now() < suppressClickUntil.current) return;
    toggleLamp();
  };

  const onSubmit = async (values: LoginFormValues) => {
    const res = await loginMutation.mutateAsync(values);
    if (res.user.role === 'Reader') {
      navigate(ROUTES.CATALOG, { replace: true });
    } else if (res.user.role === 'Librarian') {
      navigate(ROUTES.CIRCULATION, { replace: true });
    } else {
      navigate(ROUTES.DASHBOARD, { replace: true });
    }
  };

  const onRegister = async (values: RegisterFormValues) => {
    const { confirmPassword: _confirm, ...payload } = values;
    await registerMutation.mutateAsync(payload);
    navigate(ROUTES.CATALOG, { replace: true });
  };

  const quickFill = (username: string, password: string) => {
    if (apiMode !== 'local') setApiMode('local');
    setValue('username', username, { shouldValidate: true });
    setValue('password', password, { shouldValidate: true });
  };

  return (
    <div
      className={cn(
        'libhub-night',
        igniting && 'is-igniting',
        authMode === 'register' && 'is-register-mode',
        reduceMotion && 'reduce-motion'
      )}
      data-light={lamp}
    >
      {/* ---------- Cinematic night-library scene ---------- */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-0">
        <div className="login-photo absolute inset-0" />
        <div className="login-scrim absolute inset-0" />

        <div className="login-lamp">
          <div className="lamp-fixture">
            <span className="lamp-cord" />
            <span className="lamp-shade" />
            <span ref={lampBulbRef} className="lamp-bulb" />
          </div>
          <div ref={lampLightRef} className="lamp-light">
            <span className="lamp-halo" />
            <span className="lamp-cone" />
            <div className="lamp-motes">
              {DUST.map((mote, i) => (
                <span
                  key={i}
                  className="lamp-mote"
                  style={
                    {
                      '--x': `${mote.x}px`,
                      '--y': `${mote.y}px`,
                      '--s': `${mote.s}px`,
                      '--t': `${mote.t}s`,
                      '--d': `${mote.d}s`,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          </div>
        </div>

        <div className="login-vignette absolute inset-0" />
        <div className="login-grain absolute inset-0" />
      </div>

      {/* Dims the whole room when the lamp is out (kept above the content). */}
      <div aria-hidden className="scene-dim pointer-events-none fixed inset-0 z-40" />

      <div className="relative z-10 grid min-h-svh lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]">
        {/* ---------- Editorial side ---------- */}
        <aside className="relative hidden flex-col justify-between py-10 pl-20 pr-10 lg:flex xl:py-12 xl:pl-28 xl:pr-14">
          <div
            className="login-entrance flex items-center gap-3"
            style={{ animationDelay: '80ms' }}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#60a5fa]/25 bg-[#60a5fa]/10 text-[#93c5fd] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <div className="display-serif text-[20px] leading-none text-[#f1f6fd]">LibHub</div>
              <div className="mt-1.5 text-[9.5px] uppercase tracking-[0.22em] text-[#7a95b8]">
                Thư viện số Đại học
              </div>
            </div>
          </div>

          <div className="max-w-[480px] pb-8">
            <div
              className="login-entrance flex items-center gap-2.5 text-[11px] uppercase tracking-[0.3em] text-[#93b4da]"
              style={{ animationDelay: '180ms' }}
            >
              <span className="h-px w-10 bg-gradient-to-r from-[#93b4da]/70 to-transparent" />
              Góc đọc đêm
            </div>
            <blockquote
              className="login-entrance display-serif mt-6 text-[33px] leading-[1.2] text-[#f1f6fd] xl:text-[40px]"
              style={{ animationDelay: '260ms' }}
            >
              Mỗi cuốn sách là
              <br />
              một ngọn đèn nhỏ
              <br />
              <em className="text-[#7dd3fc]">giữa đêm dài.</em>
            </blockquote>
            <p
              className="login-entrance mt-6 max-w-[370px] text-[14px] leading-relaxed text-[#a9c0dc]"
              style={{ animationDelay: '340ms' }}
            >
              Ánh đèn đã bật sẵn. Chỉ cần đăng nhập, và cả thư viện sẽ mở ra trước mắt
              bạn.
            </p>
          </div>

          <div
            className="login-entrance flex items-center justify-start gap-3 text-[10.5px] leading-relaxed text-[#7a95b8]"
            style={{ animationDelay: '420ms' }}
          >
            <div>Hơn 12.000 đầu sách</div>
            <span aria-hidden className="h-3 w-px bg-[#7a95b8]/35" />
            <div>3.240 bạn đọc đang hoạt động</div>
          </div>
        </aside>

        {/* ---------- Login form ---------- */}
        <section className="relative flex min-h-svh items-center justify-center px-4 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-10">
          <div className={cn('w-full', authMode === 'register' ? 'max-w-[480px]' : 'max-w-[430px]')}>
            <div className="mb-7 flex items-center gap-3 lg:hidden">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#60a5fa]/25 bg-[#60a5fa]/10 text-[#93c5fd]">
                <BookOpen className="h-[18px] w-[18px]" />
              </div>
              <div>
                <div className="display-serif text-[18px] leading-none text-[#f1f6fd]">
                  LibHub
                </div>
                <div className="mt-1 text-[9px] uppercase tracking-[0.2em] text-[#7a95b8]">
                  Thư viện số Đại học
                </div>
              </div>
            </div>

            <div
              onPointerDownCapture={wakeLamp}
              onFocusCapture={wakeLamp}
              className="rounded-[28px] border border-white/[0.07] bg-[#060f1f]/65 p-5 shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)] backdrop-blur-2xl sm:p-8 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none"
            >
              <p
                className="login-entrance flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.3em] text-[#93b4da]"
                style={{ animationDelay: '120ms' }}
              >
                <Sparkles className="h-3 w-3" />
                {authMode === 'login' ? 'Welcome back' : 'Thẻ bạn đọc mới'}
              </p>

              <h1 className="login-entrance mt-4" style={{ animationDelay: '200ms' }}>
                <span className="display-serif block whitespace-nowrap text-[clamp(29px,9.2vw,36px)] leading-[1.05] tracking-[-0.02em] text-[#f1f6fd] sm:text-[42px]">
                  {authMode === 'login' ? 'Chào mừng trở lại.' : 'Đăng ký tài khoản.'}
                </span>
                <span className="display-serif mt-2 block bg-gradient-to-r from-[#e0efff] via-[#93c5fd] to-[#3b82f6] bg-clip-text text-[24px] italic leading-snug text-transparent sm:text-[27px]">
                  {authMode === 'login'
                    ? 'Ánh đèn đã bật sẵn cho bạn.'
                    : 'Kích hoạt thẻ thư viện số.'}
                </span>
              </h1>

              {authMode === 'login' && (
                <p
                  className="login-entrance mt-4 hidden max-w-[360px] text-[13px] leading-relaxed text-[#a9c0dc] sm:block"
                  style={{ animationDelay: '280ms' }}
                >
                  Đăng nhập để tiếp tục hành trình đọc sách, mượn trả và quản lý thẻ thư viện
                  của bạn.
                </p>
              )}

              {authMode === 'login' ? (
                <form
                  onSubmit={handleSubmit(onSubmit)}
                  className="login-entrance mt-6 space-y-4"
                  style={{ animationDelay: '400ms' }}
                >
                  <div>
                    <label
                      htmlFor="login-username"
                      className="mb-2 block pl-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#8fa9c7]"
                    >
                      Tên đăng nhập
                    </label>
                    <Input
                      id="login-username"
                      leftIcon={<UserRound className="h-4 w-4 text-[#8fb3d9]" />}
                      placeholder="librarian hoặc sv2026001"
                      autoComplete="username"
                      error={errors.username?.message}
                      className={cn('login-field', errors.username && 'login-field--error')}
                      {...register('username')}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="mb-2 block pl-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#8fa9c7]"
                    >
                      Mật khẩu
                    </label>
                    <Input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      leftIcon={<Lock className="h-4 w-4 text-[#8fb3d9]" />}
                      rightElement={
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                          title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#7a95b8] transition-colors hover:bg-white/[0.06] hover:text-[#dbeafe]"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      }
                      placeholder="••••••••"
                      autoComplete="current-password"
                      error={errors.password?.message}
                      className={cn('login-field', errors.password && 'login-field--error')}
                      {...register('password')}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loginMutation.isPending}
                    className="login-submit group mt-2"
                  >
                    {loginMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>
                      {loginMutation.isPending ? 'Đang xác thực…' : 'Đăng nhập hệ thống'}
                    </span>
                    {!loginMutation.isPending && (
                      <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                    )}
                  </button>
                </form>
              ) : (
                <form
                  onSubmit={handleRegisterSubmit(onRegister)}
                  className="login-entrance mt-6 space-y-4"
                  style={{ animationDelay: '400ms' }}
                >
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="reg-username"
                        className="mb-2 block pl-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#8fa9c7]"
                      >
                        Tên đăng nhập
                      </label>
                      <Input
                        id="reg-username"
                        leftIcon={<UserRound className="h-4 w-4 text-[#8fb3d9]" />}
                        placeholder="VD: sv2026099"
                        autoComplete="username"
                        error={registerErrors.username?.message}
                        className={cn(
                          'login-field',
                          registerErrors.username && 'login-field--error'
                        )}
                        {...registerReader('username')}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-student-code"
                        className="mb-2 block pl-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#8fa9c7]"
                      >
                        Mã SV / Giảng viên
                      </label>
                      <Input
                        id="reg-student-code"
                        leftIcon={<Hash className="h-4 w-4 text-[#8fb3d9]" />}
                        placeholder="VD: 0024410099"
                        error={registerErrors.studentCode?.message}
                        className={cn(
                          'login-field',
                          registerErrors.studentCode && 'login-field--error'
                        )}
                        {...registerReader('studentCode')}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-fullname"
                      className="mb-2 block pl-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#8fa9c7]"
                    >
                      Họ và tên
                    </label>
                    <Input
                      id="reg-fullname"
                      leftIcon={<UserRound className="h-4 w-4 text-[#8fb3d9]" />}
                      placeholder="Nguyễn Văn A"
                      autoComplete="name"
                      error={registerErrors.fullName?.message}
                      className={cn(
                        'login-field',
                        registerErrors.fullName && 'login-field--error'
                      )}
                      {...registerReader('fullName')}
                    />
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="reg-email"
                        className="mb-2 block pl-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#8fa9c7]"
                      >
                        Email trường
                      </label>
                      <Input
                        id="reg-email"
                        type="email"
                        leftIcon={<Mail className="h-4 w-4 text-[#8fb3d9]" />}
                        placeholder="sv@dthu.edu.vn"
                        autoComplete="email"
                        error={registerErrors.email?.message}
                        className={cn('login-field', registerErrors.email && 'login-field--error')}
                        {...registerReader('email')}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-phone"
                        className="mb-2 block pl-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#8fa9c7]"
                      >
                        Số điện thoại
                      </label>
                      <Input
                        id="reg-phone"
                        leftIcon={<Phone className="h-4 w-4 text-[#8fb3d9]" />}
                        placeholder="0901234567"
                        autoComplete="tel"
                        error={registerErrors.phone?.message}
                        className={cn('login-field', registerErrors.phone && 'login-field--error')}
                        {...registerReader('phone')}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-class"
                      className="mb-2 block pl-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#8fa9c7]"
                    >
                      Lớp / Khoa / Đơn vị
                    </label>
                    <Input
                      id="reg-class"
                      leftIcon={<GraduationCap className="h-4 w-4 text-[#8fb3d9]" />}
                      placeholder="VD: ĐHCNTT23A - Khoa CN&KT"
                      error={registerErrors.className?.message}
                      className={cn(
                        'login-field',
                        registerErrors.className && 'login-field--error'
                      )}
                      {...registerReader('className')}
                    />
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="reg-password"
                        className="mb-2 block pl-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#8fa9c7]"
                      >
                        Mật khẩu
                      </label>
                      <Input
                        id="reg-password"
                        type="password"
                        leftIcon={<Lock className="h-4 w-4 text-[#8fb3d9]" />}
                        placeholder="Tối thiểu 6 ký tự"
                        autoComplete="new-password"
                        error={registerErrors.password?.message}
                        className={cn(
                          'login-field',
                          registerErrors.password && 'login-field--error'
                        )}
                        {...registerReader('password')}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-confirm"
                        className="mb-2 block pl-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#8fa9c7]"
                      >
                        Xác nhận mật khẩu
                      </label>
                      <Input
                        id="reg-confirm"
                        type="password"
                        leftIcon={<Lock className="h-4 w-4 text-[#8fb3d9]" />}
                        placeholder="Nhập lại mật khẩu"
                        autoComplete="new-password"
                        error={registerErrors.confirmPassword?.message}
                        className={cn(
                          'login-field',
                          registerErrors.confirmPassword && 'login-field--error'
                        )}
                        {...registerReader('confirmPassword')}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={registerMutation.isPending}
                    className="login-submit group mt-2"
                  >
                    {registerMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>
                      {registerMutation.isPending
                        ? 'Đang tạo tài khoản…'
                        : 'Hoàn tất đăng ký & cấp thẻ'}
                    </span>
                    {!registerMutation.isPending && (
                      <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                    )}
                  </button>
                </form>
              )}

              {apiMode === 'local' && authMode === 'login' && (
                <div className="login-entrance mt-5 rounded-2xl border border-[#60a5fa]/12 bg-[#60a5fa]/[0.045] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-[#93a9c6]">
                      Tài khoản dùng thử
                    </span>
                    <span className="text-[9.5px] text-[#7a95b8]">RBAC đầy đủ</span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                    {DEMO_ACCOUNTS.map((account) => (
                      <button
                        key={account.username}
                        type="button"
                        title={`${account.username} / ${account.password}`}
                        onClick={() => quickFill(account.username, account.password)}
                        className="cursor-pointer rounded-full border border-white/10 bg-white/[0.04] py-1.5 text-[11.5px] text-[#cfe3fa] transition-colors hover:border-[#60a5fa]/35 hover:bg-[#60a5fa]/10 hover:text-[#dbeafe]"
                      >
                        {account.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div
                className="login-entrance mt-7 border-t border-white/[0.07] pt-5"
                style={{ animationDelay: '520ms' }}
              >
                {authMode === 'login' ? (
                  <p className="text-[12.5px] leading-relaxed text-[#93a9c6]">
                    Sinh viên chưa có thẻ thư viện?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        stopPulse();
                        igniteLamp();
                        setAuthMode('register');
                      }}
                      className="font-medium text-[#60a5fa] underline decoration-[#60a5fa]/40 underline-offset-4 transition-colors hover:text-[#bfdbfe] hover:decoration-[#bfdbfe]/70"
                    >
                      Đăng ký tài khoản bạn đọc
                    </button>
                  </p>
                ) : (
                  <p className="text-[12.5px] leading-relaxed text-[#93a9c6]">
                    Đã có tài khoản?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        stopPulse();
                        igniteLamp();
                        setAuthMode('login');
                      }}
                      className="font-medium text-[#60a5fa] underline decoration-[#60a5fa]/40 underline-offset-4 transition-colors hover:text-[#bfdbfe] hover:decoration-[#bfdbfe]/70"
                    >
                      Quay lại đăng nhập
                    </button>
                  </p>
                )}
                <div className="mt-5 flex items-center gap-2 text-[9.5px] uppercase tracking-[0.14em] text-[#6f88a7]">
                  <ShieldCheck className="h-3 w-3" />
                  Kết nối an toàn · LibHub 2026
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* ---------- Pull-cord lamp switch, hanging beside the form ---------- */}
      <button
        type="button"
        onClick={clickPull}
        onPointerDown={startPull}
        onPointerMove={movePull}
        onPointerUp={endPull}
        onPointerCancel={cancelPull}
        aria-pressed={lamp === 'on'}
        aria-label={lamp === 'on' ? 'Kéo dây để tắt đèn đọc' : 'Kéo dây để bật đèn đọc'}
        className={cn('login-pullchain', pulling && 'is-pulling')}
      >
        <span aria-hidden className="pullchain-swing">
          <svg
            className="pullchain-rope"
            width="220"
            height="460"
            viewBox="0 0 220 460"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                ref={ropeGradientRef}
                id="pullchain-rope-gradient"
                gradientUnits="userSpaceOnUse"
                x1="110"
                y1="0"
                x2="110"
                y2="300"
              >
                <stop offset="0" stopColor="#a9c0dc" stopOpacity="0.02" />
                <stop offset="0.16" stopColor="#a9c0dc" stopOpacity="0.3" />
                <stop offset="0.78" stopColor="#93c5fd" stopOpacity="0.6" />
                <stop offset="1" stopColor="#bfdbfe" stopOpacity="0.92" />
              </linearGradient>
            </defs>
            <path
              ref={ropePathRef}
              className="pullchain-rope-path"
              stroke="url(#pullchain-rope-gradient)"
              strokeWidth="2"
              strokeLinecap="round"
              d=""
            />
          </svg>
          <span ref={handleRef} className="pullchain-handle">
            <span className="pullchain-bead" />
            <span className="pullchain-tip">
              {lamp === 'on' ? 'Kéo để tắt đèn' : 'Kéo để bật đèn'}
            </span>
          </span>
        </span>
      </button>
    </div>
  );
}
