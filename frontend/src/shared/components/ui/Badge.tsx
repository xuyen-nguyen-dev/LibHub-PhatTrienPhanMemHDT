import * as React from 'react';
import { cn } from '@/shared/utils/cn';

export type BadgeTone = 'blue' | 'green' | 'orange' | 'red' | 'indigo' | 'teal' | 'gray' | 'purple';

const toneClasses: Record<BadgeTone, string> = {
  blue: 'bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#64A8FF]',
  green: 'bg-[#34C759]/14 text-[#1F8B3D] dark:bg-[#30D158]/20 dark:text-[#5BE37F]',
  orange: 'bg-[#FF9500]/14 text-[#B86300] dark:bg-[#FF9F0A]/20 dark:text-[#FFB340]',
  red: 'bg-[#FF3B30]/12 text-[#D9251B] dark:bg-[#FF453A]/20 dark:text-[#FF6961]',
  indigo: 'bg-[#5856D6]/12 text-[#4745B8] dark:bg-[#5E5CE6]/22 dark:text-[#8E8CF5]',
  teal: 'bg-[#30B0C7]/14 text-[#167A8C] dark:bg-[#64D2FF]/20 dark:text-[#64D2FF]',
  purple: 'bg-[#AF52DE]/12 text-[#8E35BA] dark:bg-[#BF5AF2]/20 dark:text-[#D585FF]',
  gray: 'bg-[var(--sys-fill-secondary)] text-[var(--sys-label-secondary)]',
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  dot?: boolean;
}

export function Badge({ tone = 'gray', dot = false, className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-medium leading-5 whitespace-nowrap',
        toneClasses[tone],
        className
      )}
      {...props}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-85" />}
      {children}
    </span>
  );
}
