import { useState } from 'react';
import { Check, ChevronDown, History, Trash2 } from 'lucide-react';
import { formatDate, lastServedAt, relativeDays } from '../lib/format';

export default function PersonCard({ person, position, canEdit, onTick, onDelete }) {
  const [showHistory, setShowHistory] = useState(false);

  const dates = person.land_dates ?? [];
  const last = lastServedAt(dates);

  return (
    <div className="rounded-xl border border-gray-200 bg-white transition-colors hover:border-gray-300">
      <div className="flex items-center gap-3 p-4">
        <span className="w-6 shrink-0 text-sm font-medium text-gray-400">{position}</span>

        <div className="min-w-0 grow">
          <h3 className="truncate font-semibold text-gray-900">{person.name}</h3>
          <button
            onClick={() => setShowHistory((open) => !open)}
            disabled={dates.length === 0}
            className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 disabled:hover:text-gray-500"
          >
            {last ? `Served ${relativeDays(last)}` : 'Never served'}
            {dates.length > 0 && (
              <ChevronDown
                className={`h-3 w-3 transition-transform ${showHistory ? 'rotate-180' : ''}`}
              />
            )}
          </button>
        </div>

        {canEdit && (
          <div className="flex shrink-0 items-center gap-1">
            <button
              onClick={() => onTick(person)}
              className="rounded-lg p-2 text-green-600 transition-colors hover:bg-green-50 focus:outline-none focus:ring-2 focus:ring-green-500/50"
              aria-label={`Mark ${person.name} as served`}
            >
              <Check className="h-5 w-5" />
            </button>

            <button
              onClick={() => onDelete(person)}
              className="rounded-lg p-2 text-gray-300 transition-colors hover:bg-red-50 hover:text-red-600 focus:outline-none focus:ring-2 focus:ring-red-500/50"
              aria-label={`Remove ${person.name}`}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {showHistory && dates.length > 0 && (
        <div className="border-t border-gray-200/70 px-4 py-3">
          <p className="mb-2 flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-gray-400">
            <History className="h-3 w-3" />
            {dates.length} {dates.length === 1 ? 'turn' : 'turns'}
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {[...dates]
              .slice()
              .reverse()
              .map((date, index) => (
                <li
                  key={`${date}-${index}`}
                  className="rounded-md bg-gray-100 px-2 py-0.5 text-xs text-gray-600"
                >
                  {formatDate(date)}
                </li>
              ))}
          </ul>
        </div>
      )}
    </div>
  );
}
