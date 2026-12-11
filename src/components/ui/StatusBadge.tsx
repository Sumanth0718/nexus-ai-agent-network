'use client';

import { cn } from '@/lib/utils';

type BadgeVariant =
  | 'relevant'
  | 'not_relevant'
  | 'notified'
  | 'responded'
  | 'active'
  | 'inactive'
  | 'demo'
  | 'live';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  relevant:
    'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25',
  not_relevant:
    'bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border-zinc-500/25',
  notified:
    'bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border-indigo-500/25',
  responded:
    'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/25',
  active:
    'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25',
  inactive:
    'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25',
  demo:
    'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25',
  live:
    'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25',
};

export function StatusBadge({
  variant,
  label,
  className,
}: {
  variant: BadgeVariant;
  label: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-tight',
        VARIANT_CLASSES[variant],
        className
      )}
    >
      {label}
    </span>
  );
}
