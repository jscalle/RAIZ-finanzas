import React from 'react';

/** "15 dic 2030" from an ISO date; anything else is shown as it is stored. */
export function formatDay(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d)
    .toLocaleDateString('es-CO', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
    .replace(/ de /g, ' ')
    .replace(/\./g, '');
}

interface DayGroupsProps<T> {
  items: T[];
  getDate: (item: T) => string;
  /** Text shown at the right of the day, for example its total. */
  getSummary?: (items: T[]) => string;
  renderItem: (item: T) => React.ReactNode;
}

/** A list split by day: a date pill with the day total, then its records. */
export function DayGroups<T extends { id: string }>({
  items,
  getDate,
  getSummary,
  renderItem,
}: DayGroupsProps<T>) {
  const days = new Map<string, T[]>();
  for (const item of items) {
    const date = getDate(item);
    days.set(date, [...(days.get(date) ?? []), item]);
  }
  return (
    <div className="space-y-5">
      {[...days]
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([date, dayItems]) => (
          <section key={date} aria-label={formatDay(date)}>
            <div className="mb-1 flex items-center justify-between gap-3">
              <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
                {formatDay(date)}
              </span>
              {getSummary && (
                <span className="text-xs font-semibold text-muted-foreground">
                  {getSummary(dayItems)}
                </span>
              )}
            </div>
            <ul>
              {dayItems.map((item) => (
                <li key={item.id}>{renderItem(item)}</li>
              ))}
            </ul>
          </section>
        ))}
    </div>
  );
}
