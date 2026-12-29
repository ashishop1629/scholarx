import type { ReactNode } from 'react';

type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'coral' | 'teal' | 'sky' | 'violet';

const TONE_MAP: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--sx-surface-subtle)] text-[var(--sx-text-secondary)] border-[var(--sx-border)]',
  accent: 'bg-[var(--sx-accent-soft)] text-[var(--sx-accent-text)] border-transparent',
  success: 'bg-[var(--sx-success-soft)] text-[var(--sx-success)] border-transparent',
  warning: 'bg-[var(--sx-warning-soft)] text-[var(--sx-warning)] border-transparent',
  danger: 'bg-[var(--sx-danger-soft)] text-[var(--sx-danger)] border-transparent',
  coral: 'bg-[var(--sx-coral-soft)] text-[var(--sx-coral)] border-transparent',
  teal: 'bg-[var(--sx-teal-soft)] text-[var(--sx-teal)] border-transparent',
  sky: 'bg-[var(--sx-sky-soft)] text-[var(--sx-sky)] border-transparent',
  violet: 'bg-[var(--sx-violet-soft)] text-[var(--sx-violet)] border-transparent',
};

export function Badge({
  tone = 'neutral',
  className = '',
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${TONE_MAP[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
