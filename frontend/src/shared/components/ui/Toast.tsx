import * as React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

export type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

type Listener = (item: ToastItem) => void;
const listeners = new Set<Listener>();

export const toast = {
  success(title: string, description?: string) {
    listeners.forEach((fn) => fn({ id: crypto.randomUUID(), title, description, tone: 'success' }));
  },
  error(title: string, description?: string) {
    listeners.forEach((fn) => fn({ id: crypto.randomUUID(), title, description, tone: 'error' }));
  },
  info(title: string, description?: string) {
    listeners.forEach((fn) => fn({ id: crypto.randomUUID(), title, description, tone: 'info' }));
  },
};

export function ToastViewport() {
  const [items, setItems] = React.useState<ToastItem[]>([]);

  React.useEffect(() => {
    const handler: Listener = (item) => {
      setItems((prev) => [...prev.slice(-3), item]);
      setTimeout(() => {
        setItems((prev) => prev.filter((x) => x.id !== item.id));
      }, 4200);
    };
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] flex flex-col items-center gap-2 pointer-events-none w-full max-w-md px-4">
      {items.map((item) => (
        <div
          key={item.id}
          className={cn(
            'pointer-events-auto w-full swift-glass-thick border border-[var(--sys-separator)] shadow-xl',
            'rounded-2xl px-4 py-3 flex items-start gap-3 animate-swift-sheet'
          )}
        >
          <span className="mt-0.5 shrink-0">
            {item.tone === 'success' && <CheckCircle2 className="h-5 w-5 text-[var(--sys-green)]" />}
            {item.tone === 'error' && <AlertCircle className="h-5 w-5 text-[var(--sys-red)]" />}
            {item.tone === 'info' && <Info className="h-5 w-5 text-[var(--sys-blue)]" />}
          </span>
          <div className="flex-1 min-w-0">
            <div className="text-[13.5px] font-semibold text-[var(--sys-label)] leading-snug">
              {item.title}
            </div>
            {item.description && (
              <div className="text-[12.5px] text-[var(--sys-label-secondary)] mt-0.5 leading-snug">
                {item.description}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
            className="text-[var(--sys-label-tertiary)] hover:text-[var(--sys-label)] p-0.5 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
