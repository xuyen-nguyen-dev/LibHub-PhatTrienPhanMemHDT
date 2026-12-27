import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, id, children, ...props }, ref) => {
    const generatedId = React.useId();
    const selectId = id ?? generatedId;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={selectId}
            className="block text-[12.5px] font-medium text-[var(--sys-label-secondary)] px-1"
          >
            {label}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            className={cn(
              'w-full h-8.5 appearance-none rounded-full bg-white/65 dark:bg-white/8 border border-white/60 dark:border-white/14 backdrop-blur-md',
              'pl-4 pr-9 text-[13.5px] text-[var(--sys-label)] cursor-pointer',
              'transition-all duration-200 focus:outline-none focus:bg-white/95 dark:focus:bg-white/14',
              'focus:border-[var(--sys-blue)] focus:ring-3 focus:ring-[var(--sys-blue)]/18',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              error && 'border-[var(--sys-red)]',
              className
            )}
            {...props}
          >
            {children}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--sys-label-tertiary)]" />
        </div>
        {error && <p className="text-[12px] text-[var(--sys-red)] px-1">{error}</p>}
      </div>
    );
  }
);
Select.displayName = 'Select';
