import * as React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  mode?: 'modal' | 'drawer';
  maxWidthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  mode = 'modal',
  maxWidthClass = 'max-w-lg',
  children,
  footer,
}: SheetProps) {
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className={cn(
        'fixed inset-0 z-50 flex',
        mode === 'modal' ? 'items-center justify-center p-4' : 'items-stretch justify-end'
      )}
    >
      <div
        className="fixed inset-0 bg-black/35 backdrop-blur-[4px] transition-opacity"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          'relative z-10 flex flex-col w-full overflow-hidden',
          mode === 'modal'
            ? cn('swift-sheet max-h-[88vh] animate-swift-sheet', maxWidthClass)
            : cn(
                'h-full bg-[var(--sys-bg-elevated)] border-l border-[var(--sys-separator)] shadow-2xl animate-swift-drawer',
                maxWidthClass
              )
        )}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[var(--sys-separator)] swift-glass-thick">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold text-[var(--sys-label)] tracking-[-0.01em] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[12.5px] text-[var(--sys-label-secondary)] mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="h-7.5 w-7.5 rounded-full bg-[var(--sys-fill-secondary)] hover:bg-[var(--sys-fill-primary)] text-[var(--sys-label-secondary)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <div className="px-5 py-3.5 border-t border-[var(--sys-separator)] bg-[var(--sys-bg-tertiary)]/80 flex items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
