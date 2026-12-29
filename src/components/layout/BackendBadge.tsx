import { Cloud, HardDrive } from 'lucide-react';
import { useApp } from '../../context/appContextStore';

export function BackendBadge({ compact = false }: { compact?: boolean }) {
  const { backendMode } = useApp();

  if (backendMode === 'firebase') {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sx-success-soft)] px-2.5 py-1 text-xs font-medium text-[var(--sx-success)]"
        title="Connected to Firebase Auth & Cloud Firestore (scholarx-db)"
      >
        <Cloud className="h-3.5 w-3.5" />
        {!compact && 'Firebase synced'}
      </span>
    );
  }

  if (backendMode === 'supabase') {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sx-success-soft)] px-2.5 py-1 text-xs font-medium text-[var(--sx-success)]"
        title="Connected to Supabase PostgreSQL with Row Level Security"
      >
        <Cloud className="h-3.5 w-3.5" />
        {!compact && 'Supabase synced'}
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sx-accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--sx-accent-text)]"
      title="Cloud backend not configured — running with persistent local browser storage."
    >
      <HardDrive className="h-3.5 w-3.5" />
      {!compact && 'Local preview'}
    </span>
  );
}
