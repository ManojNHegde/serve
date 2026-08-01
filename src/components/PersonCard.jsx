import { useState } from 'react';
import { Check, ChevronDown, History, Trash2 } from 'lucide-react';
import {
  avatarColor,
  formatDate,
  initials,
  lastServedAt,
  relativeDays,
} from '../lib/format';

// Position 1 is rendered as a highlighted "up next" card — the whole point
// of the app is that this person is obvious at a glance.
export default function PersonCard({ person, position, canEdit, onTick, onDelete }) {
  const [showHistory, setShowHistory] = useState(false);

  const dates = person.land_dates ?? [];
  const last = lastServedAt(dates);
  const featured = position === 1;

  return (
    <div
      className={`rounded-xl border transition-colors ${
        featured
          ? 'border-blue-200 bg-blue-50 shadow-sm'
          : 'border-gray-200 bg-white hover:border-gray-300'
      }`}
    >
      <div className="flex items-center gap-3 p-4">
        {featured ? (
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-base font-semibold text-white ${avatarColor(
              person.name
            )}`}
          >
            {initials(person.name)}
          </div>
        ) : (
          <div className="flex w-8 shrink-0 items-center gap-2">
            <span className="text-sm font-medium text-gray-400">{position}</span>
          </div>
        )}

        <div className="min-w-0 grow">
          {featured && (
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
              Up next
            </p>
          )}
          <h3
            className={`truncate font-semibold text-gray-900 ${
              featured ? 'text-lg' : 'text-base'
            }`}
          >
            {person.name}
          </h3>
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
              className={`flex items-center gap-1 rounded-lg font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-green-500/50 ${
                featured
                  ? 'bg-green-600 px-3 py-2 text-sm text-white hover:bg-green-700'
                  : 'p-2 text-green-600 hover:bg-green-50'
              }`}
              aria-label={`Mark ${person.name} as served`}
            >
              <Check className="h-5 w-5" />
              {featured && 'Served'}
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
