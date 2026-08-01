import { supabase } from './supabase';

// Excel sheet names cap at 31 characters, cannot contain : \ / ? * [ ]
// and must be unique within the workbook.
function toSheetName(title, taken) {
  const base =
    (title || 'Sheet').replace(/[:\\/?*[\]]/g, ' ').trim().slice(0, 31) || 'Sheet';

  let name = base;
  let n = 2;
  while (taken.has(name.toLowerCase())) {
    const suffix = ` (${n})`;
    name = base.slice(0, 31 - suffix.length) + suffix;
    n += 1;
  }

  taken.add(name.toLowerCase());
  return name;
}

const bold = (value) => ({ value, fontWeight: 'bold' });
const dateCell = (date) => ({ value: date, type: Date, format: 'dd/mm/yyyy' });

export function buildSheets(lists, people) {
  const taken = new Set();

  return lists.map((list) => {
    const members = people
      .filter((person) => person.list_id === list.id)
      .map((person) => ({
        name: person.name,
        // Oldest turn first, so "Turn 1" is genuinely their first turn.
        dates: (person.land_dates ?? [])
          .map((date) => new Date(date))
          .sort((a, b) => a - b),
      }));

    // Same order as the app: whoever served longest ago is at the top.
    members.sort((a, b) => {
      const lastA = a.dates.length ? a.dates[a.dates.length - 1] : new Date(0);
      const lastB = b.dates.length ? b.dates[b.dates.length - 1] : new Date(0);
      return lastA - lastB;
    });

    // The sheet is as wide as the busiest person in this list.
    const mostTurns = members.reduce((max, m) => Math.max(max, m.dates.length), 0);

    const header = [
      bold('Person'),
      bold('Times served'),
      bold('Last served'),
      ...Array.from({ length: mostTurns }, (_, i) => bold(`Turn ${i + 1}`)),
    ];

    const rows = members.map((member) => [
      { value: member.name, type: String },
      { value: member.dates.length, type: Number },
      member.dates.length ? dateCell(member.dates[member.dates.length - 1]) : null,
      ...member.dates.map(dateCell),
    ]);

    return {
      sheet: toSheetName(list.title, taken),
      data: [header, ...rows],
      columns: [
        { width: 28 },
        { width: 13 },
        { width: 14 },
        ...Array.from({ length: mostTurns }, () => ({ width: 12 })),
      ],
    };
  });
}

function fileName() {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `pali-history-${d.getFullYear()}-${month}-${day}.xlsx`;
}

// Exports every list as its own sheet. Reading is public, so this works
// signed out too.
export async function exportHistory() {
  const [listResult, peopleResult] = await Promise.all([
    supabase.from('lists').select('id, title').order('created_at'),
    supabase.from('people').select('name, land_dates, list_id'),
  ]);

  if (listResult.error) throw listResult.error;
  if (peopleResult.error) throw peopleResult.error;

  const lists = listResult.data ?? [];
  if (lists.length === 0) throw new Error('There is nothing to export yet.');

  const sheets = buildSheets(lists, peopleResult.data ?? []);

  // Loaded on demand — the writer is a big dependency and most visits
  // never export anything.
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  await writeXlsxFile(sheets).toFile(fileName());

  return lists.length;
}
