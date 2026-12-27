import * as React from 'react';
import { cn } from '@/shared/utils/cn';

export function SwiftCard({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('swift-card light-sweep', className)} {...props}>
      {children}
    </div>
  );
}

export function InsetGroup({
  title,
  footer,
  className,
  children,
}: {
  title?: string;
  footer?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {title && (
        <div className="px-4 text-[11.5px] font-semibold uppercase tracking-[0.05em] text-[var(--sys-label-tertiary)]">
          {title}
        </div>
      )}
      <div className="swift-card overflow-hidden divide-y divide-[var(--sys-separator)]">
        {children}
      </div>
      {footer && (
        <div className="px-4 text-[12px] text-[var(--sys-label-tertiary)]">{footer}</div>
      )}
    </div>
  );
}

export function InsetRow({
  label,
  description,
  trailing,
  icon,
  className,
  onClick,
}: {
  label: React.ReactNode;
  description?: React.ReactNode;
  trailing?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'w-full flex items-center justify-between gap-4 px-4 py-3 text-left',
        onClick && 'cursor-pointer hover:bg-white/45 dark:hover:bg-white/8 transition-colors',
        className
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        {icon && <div className="shrink-0">{icon}</div>}
        <div className="min-w-0">
          <div className="text-[14px] font-medium text-[var(--sys-label)] truncate">{label}</div>
          {description && (
            <div className="text-[12.5px] text-[var(--sys-label-secondary)]">{description}</div>
          )}
        </div>
      </div>
      {trailing && <div className="shrink-0 flex items-center gap-2">{trailing}</div>}
    </Comp>
  );
}
