import * as React from 'react';
import { cn } from '@/shared/utils/cn';

interface StickyFilterBarProps {
  className?: string;
  children: React.ReactNode;
}

/**
 * Filter bar that stays pinned to the top of the page scroll area.
 * Gains an elevated glass look once it is stuck above the content beneath.
 */
export function StickyFilterBar({ className, children }: StickyFilterBarProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = React.useState(false);

  React.useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const scroller = node.closest('main');
    const update = () => {
      const containerTop = scroller?.getBoundingClientRect().top ?? 0;
      setStuck(node.getBoundingClientRect().top <= containerTop + 1);
    };

    update();
    scroller?.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      scroller?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return (
    <div
      ref={ref}
      className={cn('swift-card sticky-filter', stuck && 'sticky-filter-stuck', className)}
    >
      {children}
    </div>
  );
}
