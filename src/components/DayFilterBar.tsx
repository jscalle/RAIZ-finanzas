import React from 'react';
import { Calendar, X } from 'lucide-react';

const MONTH_ABBR_ES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

export function getMonthBounds(activeMonth?: string): {
  min?: string;
  max?: string;
} {
  if (!activeMonth || !/^\d{4}-\d{2}$/.test(activeMonth)) {
    return {};
  }
  const [yearStr, monthStr] = activeMonth.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return {};
  }
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    min: `${activeMonth}-01`,
    max: `${activeMonth}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function formatShortDayLabel(dateISO: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateISO);
  if (!match) return dateISO;
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthLabel = MONTH_ABBR_ES[monthIndex];
  if (!monthLabel || !Number.isInteger(day)) return dateISO;
  return `${day} ${monthLabel}`;
}

function getDefaultTodayISO(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Bogota',
    }).format(new Date());
  } catch {
    return new Date().toISOString().split('T')[0];
  }
}

export interface DayFilterBarProps {
  selectedDate: string;
  onChange: (date: string) => void;
  availableDates: string[];
  countByDate: Map<string, number>;
  totalCount: number;
  activeMonth?: string;
  accent?: 'rose' | 'emerald';
  inputId: string;
  ariaLabel: string;
  testId: string;
  todayISO?: string;
  summaryText?: React.ReactNode;
}

const ACCENT_STYLES = {
  rose: {
    icon: 'text-rose-400',
    focus: 'focus:border-rose-400',
    chipActive: 'bg-rose-400 text-[#070809] border-rose-400',
    clearBtn: 'bg-rose-500/10 text-rose-400 hover:bg-rose-500/20',
  },
  emerald: {
    icon: 'text-emerald-400',
    focus: 'focus:border-emerald-400',
    chipActive: 'bg-emerald-400 text-[#070809] border-emerald-400',
    clearBtn: 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20',
  },
};

export default function DayFilterBar({
  selectedDate,
  onChange,
  availableDates,
  countByDate,
  totalCount,
  activeMonth,
  accent = 'rose',
  inputId,
  ariaLabel,
  testId,
  todayISO,
  summaryText,
}: DayFilterBarProps) {
  const styles = ACCENT_STYLES[accent];
  const { min, max } = getMonthBounds(activeMonth);
  const today = todayISO ?? getDefaultTodayISO();
  const canSelectToday =
    !activeMonth || activeMonth === 'all' || today.startsWith(activeMonth);

  return (
    <div
      className="space-y-2.5 rounded-xl border border-border/40 bg-muted/20 p-3.5"
      data-testid={testId}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Calendar className={`h-3.5 w-3.5 ${styles.icon} shrink-0`} />
          <label
            htmlFor={inputId}
            className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground shrink-0"
          >
            Filtrar por día
          </label>
          <input
            id={inputId}
            type="date"
            aria-label={ariaLabel}
            value={selectedDate}
            min={min}
            max={max}
            onChange={(e) => onChange(e.target.value)}
            className={`px-2.5 py-1.5 rounded-lg border border-border/60 bg-card text-xs text-foreground font-mono focus:outline-none ${styles.focus} cursor-pointer`}
          />
          {canSelectToday && (
            <button
              type="button"
              onClick={() => onChange(selectedDate === today ? '' : today)}
              aria-pressed={selectedDate === today}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer border ${
                selectedDate === today
                  ? styles.chipActive
                  : 'bg-card text-muted-foreground border-border/60 hover:text-foreground'
              }`}
            >
              Hoy
            </button>
          )}
        </div>

        {selectedDate && (
          <div className="flex items-center justify-between sm:justify-end gap-2 text-xs">
            {summaryText && (
              <span className="font-mono text-muted-foreground">
                {summaryText}
              </span>
            )}
            <button
              type="button"
              onClick={() => onChange('')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg ${styles.clearBtn} text-[11px] font-semibold transition-colors cursor-pointer`}
            >
              <X className="h-3 w-3" />
              Quitar día
            </button>
          </div>
        )}
      </div>

      {availableDates.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => onChange('')}
            aria-pressed={selectedDate === ''}
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
              selectedDate === ''
                ? styles.chipActive
                : 'bg-card text-muted-foreground border-border/60 hover:text-foreground'
            }`}
          >
            Todos los días ({totalCount})
          </button>
          {availableDates.map((dateISO) => {
            const isSelected = selectedDate === dateISO;
            const count = countByDate.get(dateISO) ?? 0;
            return (
              <button
                key={dateISO}
                type="button"
                onClick={() => onChange(isSelected ? '' : dateISO)}
                aria-pressed={isSelected}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer border flex items-center gap-1.5 ${
                  isSelected
                    ? styles.chipActive
                    : 'bg-card text-muted-foreground border-border/60 hover:text-foreground'
                }`}
              >
                <span>{formatShortDayLabel(dateISO)}</span>
                <span className="opacity-75 font-mono text-[10px]">
                  ({count})
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
