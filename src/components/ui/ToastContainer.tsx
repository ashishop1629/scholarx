import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../../context/appContextStore';

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed right-4 bottom-4 z-50 flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2"
      aria-live="polite"
      role="status"
    >
      {toasts.map((toast) => {
        const icon =
          toast.kind === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--sx-success)]" />
          ) : toast.kind === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-[var(--sx-danger)]" />
          ) : (
            <Info className="h-4 w-4 shrink-0 text-[var(--sx-accent)]" />
          );

        return (
          <div
            key={toast.id}
            className="sx-card-flat animate-fade-in flex items-center gap-3 px-4 py-3 text-sm"
          >
            {icon}
            <span className="flex-1 text-[var(--sx-text)]">{toast.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-1 text-[var(--sx-text-muted)] hover:bg-[var(--sx-surface-subtle)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
