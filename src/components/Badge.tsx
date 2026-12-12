import type { ReactNode } from 'react';

type BadgeVariant = 'success' | 'warning' | 'error' | 'neutral';

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  dot?: boolean;
  className?: string;
}

const STYLES: Record<BadgeVariant, { wrap: string; dot: string }> = {
  success: {
    wrap: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
    dot: 'bg-emerald-600',
  },
  warning: {
    wrap: 'bg-amber-50 text-amber-800 border-amber-200/80',
    dot: 'bg-amber-600',
  },
  error: {
    wrap: 'bg-rose-50 text-rose-800 border-rose-200/80',
    dot: 'bg-rose-600',
  },
  neutral: {
    wrap: 'bg-slate-100 text-slate-700 border-slate-200/80',
    dot: 'bg-slate-400',
  },
};

export function Badge({ variant = 'neutral', children, dot = true, className = '' }: BadgeProps) {
  const s = STYLES[variant];
  return (
    <span
      role="status"
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border font-label text-label-sm whitespace-nowrap ${s.wrap} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${s.dot}`} aria-hidden="true" />}
      <span>{children}</span>
    </span>
  );
}
