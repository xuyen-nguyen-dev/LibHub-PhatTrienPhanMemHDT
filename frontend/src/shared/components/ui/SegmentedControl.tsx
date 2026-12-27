import { cn } from '@/shared/utils/cn';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  fullWidth = false,
  className,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  fullWidth?: boolean;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        'inline-flex items-center rounded-full bg-white/55 dark:bg-white/10 border border-white/55 dark:border-white/12 p-0.5 gap-0.5 backdrop-blur-md shadow-xs',
        fullWidth && 'w-full flex',
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              'relative inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1 text-[12.5px] font-medium',
              'transition-all duration-250 ease-out cursor-pointer select-none',
              fullWidth && 'flex-1 px-2.5',
              active
                ? 'bg-[#0B2545] dark:bg-[var(--sys-blue)] text-white shadow-sm'
                : 'text-[var(--sys-label-secondary)] hover:text-[var(--sys-label)]'
            )}
          >
            <span>{opt.label}</span>
            {typeof opt.count === 'number' && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.2 text-[11px] font-semibold tabular-nums',
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--sys-fill-secondary)] text-[var(--sys-label-secondary)]'
                )}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
