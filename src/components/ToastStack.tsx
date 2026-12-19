import { X } from 'lucide-react';
import { useTaskFlow } from '../context/TaskFlowContext';

export function ToastStack() {
  const { toasts, dismissToast } = useTaskFlow();
  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed right-5 bottom-5 z-50 flex w-full max-w-sm flex-col gap-2"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm shadow-sm transition-opacity ${
            toast.tone === 'error'
              ? 'border-red-200 bg-status-danger-soft text-status-danger'
              : 'border-border-strong bg-surface text-ink'
          }`}
        >
          <span className="min-w-0 flex-1 leading-snug">{toast.text}</span>
          <div className="flex shrink-0 items-center gap-2">
            {toast.onUndo && toast.undoLabel && (
              <button
                type="button"
                onClick={() => {
                  toast.onUndo?.();
                  dismissToast(toast.id);
                }}
                className="text-xs font-semibold text-accent hover:text-accent-hover whitespace-nowrap shrink-0"
              >
                {toast.undoLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
