import type { ReactNode } from 'react';

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="sx-surface-subtle flex flex-col items-center justify-center px-6 py-10 text-center">
      <div className="mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--sx-accent-soft)] via-[var(--sx-sky-soft)] to-[var(--sx-coral-soft)] text-[var(--sx-accent)] shadow-sm">
        {icon}
      </div>
      <h3 className="text-base font-bold">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[var(--sx-text-muted)]">{description}</p>
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2.5">{action}</div>}
    </div>
  );
}
