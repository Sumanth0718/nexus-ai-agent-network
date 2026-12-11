'use client';

import { cn } from '@/lib/utils';

const COMPANY_STYLES: Record<string, string> = {
  swiggy: 'bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30',
  phonepe: 'bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/30',
  'hdfc bank': 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30',
  flipkart: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
  'bajaj auto': 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
  zomato: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
  paytm: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
  'ather energy': 'bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30',
};

export function CompanyAvatar({
  company,
  size = 'md',
}: {
  company: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const key = company.toLowerCase().trim();
  const colorClass =
    COMPANY_STYLES[key] ??
    'bg-zinc-500/15 text-zinc-700 dark:text-zinc-300 border-zinc-500/30';

  const initials = company
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  const sizeClass =
    size === 'sm'
      ? 'h-7 w-7 text-[11px]'
      : size === 'lg'
        ? 'h-11 w-11 text-sm'
        : 'h-9 w-9 text-xs';

  return (
    <div
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-md border font-semibold tracking-tight',
        sizeClass,
        colorClass
      )}
      title={company}
    >
      {initials || 'AI'}
    </div>
  );
}
