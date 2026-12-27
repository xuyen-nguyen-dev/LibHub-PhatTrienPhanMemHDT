import * as React from 'react';
import { Inbox } from 'lucide-react';

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6">
      <div className="h-12 w-12 rounded-2xl bg-[var(--sys-fill-secondary)] text-[var(--sys-label-tertiary)] flex items-center justify-center mb-3.5">
        {icon ?? <Inbox className="h-6 w-6" />}
      </div>
      <h3 className="text-[16px] font-semibold text-[var(--sys-label)]">{title}</h3>
      {description && (
        <p className="text-[13.5px] text-[var(--sys-label-secondary)] mt-1 max-w-md">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
