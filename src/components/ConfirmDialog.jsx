import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check } from 'lucide-react';
import { todayInputValue } from '../lib/format';

// A styled replacement for window.confirm, so every confirmation in the app
// looks the same. `tone` picks between the green "go ahead" and the red
// "this destroys something" treatment.
//
// With `withDate`, the dialog also offers a date — today unless the user
// changes it — and hands the chosen value to onConfirm.
export default function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Confirm',
  tone = 'default',
  withDate = false,
  onConfirm,
  onCancel,
}) {
  const confirmRef = useRef(null);
  const [date, setDate] = useState(todayInputValue());
  const isDanger = tone === 'danger';

  useEffect(() => {
    confirmRef.current?.focus();

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onCancel();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full ${
            isDanger ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'
          }`}
        >
          {isDanger ? (
            <AlertTriangle className="h-6 w-6" />
          ) : (
            <Check className="h-6 w-6" />
          )}
        </div>

        <h2 className="text-center text-lg font-semibold text-gray-900">{title}</h2>
        {message && (
          <p className="mt-2 text-center text-sm text-gray-500">{message}</p>
        )}

        {withDate && (
          <label className="mt-5 block">
            <span className="mb-1 block text-sm font-medium text-gray-700">
              Date served
            </span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/30"
            />
          </label>
        )}

        <div className="mt-6 flex gap-2">
          <button
            onClick={onCancel}
            className="grow rounded-lg border border-gray-300 px-4 py-2 font-medium text-gray-700 transition-colors hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            ref={confirmRef}
            onClick={() => onConfirm(withDate ? date : undefined)}
            className={`grow rounded-lg px-4 py-2 font-medium text-white transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${
              isDanger
                ? 'bg-red-600 hover:bg-red-700 focus:ring-red-500'
                : 'bg-green-600 hover:bg-green-700 focus:ring-green-500'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
