import * as React from 'react';
import { useUiStore } from '@/shared/stores/useUiStore';

interface Ripple {
  id: number;
  x: number;
  y: number;
}

const RIPPLE_LIFETIME_MS = 1600;
const MAX_RIPPLES = 8;

/**
 * Global click effect: a water-drop ripple spreading from the pointer position.
 * Purely decorative (pointer-events: none) and disabled when reduced motion is on.
 */
export function ClickRipple() {
  const reduceMotion = useUiStore((s) => s.reduceMotion);
  const [ripples, setRipples] = React.useState<Ripple[]>([]);
  const idRef = React.useRef(0);
  const timersRef = React.useRef<number[]>([]);

  React.useEffect(() => {
    if (reduceMotion) return;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;

      const id = ++idRef.current;
      setRipples((prev) => [...prev.slice(-(MAX_RIPPLES - 1)), { id, x: e.clientX, y: e.clientY }]);

      const timer = window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
        timersRef.current = timersRef.current.filter((t) => t !== timer);
      }, RIPPLE_LIFETIME_MS);
      timersRef.current.push(timer);
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [reduceMotion]);

  React.useEffect(
    () => () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
    },
    []
  );

  if (reduceMotion) return null;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[100] overflow-hidden">
      {ripples.map((r) => (
        <span key={r.id} className="water-ripple" style={{ left: r.x, top: r.y }}>
          <span className="water-ripple-ring" />
          <span className="water-ripple-ring" />
          <span className="water-ripple-ring" />
        </span>
      ))}
    </div>
  );
}
