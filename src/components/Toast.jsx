import { AlertCircle, CheckCircle2, X } from 'lucide-react';

// One transient message pinned to the bottom of the screen, optionally
// carrying an action (used for undoing an accidental tick).
export default function Toast({ toast, onDismiss }) {
  if (!toast) return null;

  const isError = toast.type === 'error';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center p-4">
      <div
        role="status"
        className={`pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-xl px-4 py-3 shadow-lg ${
          isError ? 'bg-red-600 text-white' : 'bg-gray-900 text-white'
        }`}
      >
        {isError ? (
          <AlertCircle className="h-5 w-5 shrink-0" />
        ) : (
          <CheckCircle2 className="h-5 w-5 shrink-0" />
        )}

        <p className="grow text-sm">{toast.message}</p>

        {toast.action && (
          <button
            onClick={() => {
              toast.action.onClick();
              onDismiss();
            }}
            className="shrink-0 rounded-lg px-2 py-1 text-sm font-semibold underline underline-offset-2 hover:bg-white/10"
          >
            {toast.action.label}
          </button>
        )}

        <button
          onClick={onDismiss}
          className="shrink-0 rounded-lg p-1 hover:bg-white/10"
          aria-label="Dismiss"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
