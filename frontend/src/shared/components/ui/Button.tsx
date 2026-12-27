import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

export type ButtonVariant = 'filled' | 'tinted' | 'gray' | 'plain' | 'destructive' | 'outline';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  pill?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  filled:
    'bg-gradient-to-r from-[#0B3B6E] to-[#1D63DC] text-white hover:brightness-110 active:scale-[0.97] shadow-[0_6px_18px_rgba(29,99,220,0.28)]',
  tinted:
    'bg-[#1D63DC]/12 text-[var(--sys-blue)] hover:bg-[#1D63DC]/20 active:scale-[0.97] border border-[#1D63DC]/15 dark:bg-[#3B82F6]/20 dark:hover:bg-[#3B82F6]/28',
  gray:
    'bg-white/60 dark:bg-white/10 text-[var(--sys-label)] hover:bg-white/85 dark:hover:bg-white/18 border border-white/50 dark:border-white/15 active:scale-[0.97] backdrop-blur-md',
  outline:
    'bg-transparent border border-[var(--sys-separator-opaque)] text-[var(--sys-label)] hover:bg-[var(--sys-fill-tertiary)] active:scale-[0.97]',
  plain:
    'bg-transparent text-[var(--sys-blue)] hover:bg-[#1D63DC]/10 active:opacity-70',
  destructive:
    'bg-[var(--sys-red)]/12 text-[var(--sys-red)] hover:bg-[var(--sys-red)]/22 border border-[var(--sys-red)]/20 active:scale-[0.97]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8.5 px-3.5 text-[12.5px] gap-1.5',
  md: 'h-8.5 px-4 text-[13.5px] gap-2',
  lg: 'h-11 px-5 text-[14.5px] gap-2',
  icon: 'h-9 w-9 p-0 justify-center',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'filled',
      size = 'md',
      loading = false,
      pill = true,
      disabled,
      children,
      type = 'button',
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={cn(
          'inline-flex items-center justify-center font-medium select-none cursor-pointer',
          'transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sys-blue)]/40',
          'disabled:opacity-45 disabled:pointer-events-none',
          pill ? 'rounded-full' : 'rounded-[12px]',
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';
