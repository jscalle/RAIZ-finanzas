import React, { useState } from 'react';
import {
  Banknote,
  ChevronDown,
  CreditCard,
  Landmark,
  PiggyBank,
  Smartphone,
  TrendingUp,
} from 'lucide-react';
import { Topic } from '../types';
import { formatAmount, readEntry } from '../lib/quickEntry';
import { parseMoney } from '../lib/savingsPockets';
import { formatDay } from './DayGroups';
import { renderIcon } from './renderIcon';
import { Sheet } from './Sheet';

export interface MovementDraft {
  type: 'EXPENSE' | 'INCOME';
  description: string;
  amount: number;
  topicId: string;
  date: string;
  method: 'DEBITO' | 'CREDITO' | 'EFECTIVO' | 'DIGITAL';
  source: 'INGRESOS' | 'AHORROS';
  confirmed: boolean;
}

interface MovementFormProps {
  title: string;
  submitLabel: string;
  initial: MovementDraft;
  topics: Topic[];
  /**
   * For movements captured automatically: only description, amount and category are
   * shown, and everything else, including the type, waits under "Ver más".
   */
  captured?: boolean;
  onSubmit: (draft: MovementDraft) => void;
  onClose: () => void;
}

const METHODS = {
  EXPENSE: [
    { value: 'DEBITO', label: 'Débito', icon: Landmark },
    { value: 'CREDITO', label: 'Crédito', icon: CreditCard },
    { value: 'EFECTIVO', label: 'Efectivo', icon: Banknote },
  ],
  INCOME: [
    { value: 'DIGITAL', label: 'Transferencia', icon: Smartphone },
    { value: 'EFECTIVO', label: 'Efectivo', icon: Banknote },
  ],
} as const;

const SOURCES = [
  { value: 'INGRESOS', label: 'Ingresos', icon: TrendingUp },
  { value: 'AHORROS', label: 'Ahorros', icon: PiggyBank },
] as const;

const TYPES = [
  { value: 'EXPENSE', label: 'Gasto' },
  { value: 'INCOME', label: 'Ingreso' },
] as const;

function Choice<T extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: readonly { value: T; label: string; icon?: React.ElementType }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-xs font-medium text-muted-foreground">
        {legend}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map(({ value: option, label, icon: Icon }) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => onChange(option)}
            className={`flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors ${
              value === option
                ? 'border-primary bg-primary/15 text-foreground'
                : 'border-border bg-card text-muted-foreground hover:text-foreground'
            }`}
          >
            {Icon && <Icon className="size-4" />}
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Short form for a movement: what, how much and category; the rest is secondary. */
export function MovementForm({
  title,
  submitLabel,
  initial,
  topics,
  captured = false,
  onSubmit,
  onClose,
}: MovementFormProps) {
  const [draft, setDraft] = useState(initial);
  // What was typed, in the order it was typed. The form reads it either way round.
  const [fields, setFields] = useState<[string, string]>([
    initial.description,
    initial.amount > 0 ? formatAmount(initial.amount) : '',
  ]);
  const [showMore, setShowMore] = useState(false);
  const [error, setError] = useState('');

  const entry = readEntry(...fields);
  const set = (change: Partial<MovementDraft>) =>
    setDraft((d) => ({ ...d, ...change }));
  const setField = (index: 0 | 1, text: string) =>
    setFields((f) => (index === 0 ? [text, f[1]] : [f[0], text]));

  const topicsOf = (type: MovementDraft['type']) =>
    topics.filter((t) => t.type === type || t.type === 'BOTH');
  const options = topicsOf(draft.type);
  const topic = options.find((t) => t.id === draft.topicId);

  const changeType = (type: MovementDraft['type']) => {
    const allowed = topicsOf(type);
    set({
      type,
      topicId: allowed.some((t) => t.id === draft.topicId)
        ? draft.topicId
        : (allowed[0]?.id ?? ''),
      method: METHODS[type].some((m) => m.value === draft.method)
        ? draft.method
        : METHODS[type][0].value,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (entry.amount === null || entry.amount <= 0) {
      setError('Falta el valor. Escríbelo en números, por ejemplo 25.000.');
      return;
    }
    if (!entry.description) {
      setError('Falta la descripción.');
      return;
    }
    if (!topic) {
      setError('Elige una categoría.');
      return;
    }
    if (!draft.date) {
      setShowMore(true);
      setError('Elige una fecha.');
      return;
    }
    try {
      onSubmit({
        ...draft,
        description: entry.description,
        amount: entry.amount,
        source: draft.type === 'EXPENSE' ? draft.source : 'INGRESOS',
      });
    } catch (err) {
      setError((err instanceof Error && err.message) || 'No se pudo guardar.');
    }
  };

  const methodChoice = (
    <Choice
      legend={draft.type === 'EXPENSE' ? 'Método de pago' : 'Cómo llegó'}
      options={METHODS[draft.type]}
      value={draft.method}
      onChange={(method) => set({ method })}
    />
  );
  const sourceChoice = draft.type === 'EXPENSE' && (
    <Choice
      legend="Sale de"
      options={SOURCES}
      value={draft.source}
      onChange={(source) => set({ source })}
    />
  );

  // What "Ver más" hides stays readable, so nothing wrong is saved unseen.
  const hidden = [
    captured && TYPES.find((t) => t.value === draft.type)?.label,
    captured &&
      METHODS[draft.type].find((m) => m.value === draft.method)?.label,
    captured &&
      draft.type === 'EXPENSE' &&
      `Sale de ${draft.source === 'AHORROS' ? 'ahorros' : 'ingresos'}`,
    draft.date ? formatDay(draft.date) : 'Sin fecha',
    !captured && !draft.confirmed && 'Por confirmar',
  ].filter(Boolean);

  return (
    <Sheet title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-1">
          {([0, 1] as const).map((index) => {
            const isAmount = entry.amountField === index;
            const other = fields[index === 0 ? 1 : 0];
            const name = isAmount ? 'Valor' : 'Descripción';
            // A number pad only once the other field already holds the description.
            const needsNumber =
              other.trim() !== '' && parseMoney(other) === null;
            return (
              <div
                key={index}
                className="flex items-center justify-center gap-1"
              >
                {isAmount && fields[index] && (
                  <span
                    aria-hidden
                    className="text-2xl font-bold text-muted-foreground"
                  >
                    $
                  </span>
                )}
                <span
                  className={`inline-grid min-w-0 py-1 font-extrabold text-foreground ${
                    isAmount ? 'text-4xl' : 'text-2xl'
                  } ${isAmount && fields[index] ? '' : 'w-full'}`}
                >
                  {/* Sizes the field to its text, so "$" stays next to the number. */}
                  <span
                    aria-hidden
                    className="invisible col-start-1 row-start-1 overflow-hidden whitespace-pre px-0.5"
                  >
                    {isAmount ? fields[index] : ''}
                  </span>
                  <input
                    type="text"
                    size={1}
                    aria-label={name}
                    placeholder={name}
                    autoFocus={index === 0 && !initial.description}
                    autoComplete="off"
                    inputMode={needsNumber ? 'decimal' : 'text'}
                    enterKeyHint={index === 0 ? 'next' : 'done'}
                    value={fields[index]}
                    onChange={(e) => setField(index, e.target.value)}
                    onBlur={() => {
                      if (isAmount && entry.amount !== null) {
                        setField(index, formatAmount(entry.amount));
                      }
                    }}
                    className="col-start-1 row-start-1 w-full min-w-0 bg-transparent text-center placeholder:text-muted-foreground/50 focus:outline-none"
                  />
                </span>
              </div>
            );
          })}
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-2xl bg-expense-muted px-4 py-2.5 text-center text-sm text-expense"
          >
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2">
          <label className="relative flex min-h-11 max-w-full items-center gap-2 rounded-full border border-border bg-card pl-4 pr-3 text-sm font-semibold text-foreground focus-within:border-primary">
            {renderIcon(
              topic?.icon ?? 'Shapes',
              'size-4 shrink-0 text-primary'
            )}
            <span className="truncate" aria-hidden>
              {topic?.name ?? 'Categoría'}
            </span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
            <select
              aria-label="Categoría"
              value={topic ? draft.topicId : ''}
              onChange={(e) => set({ topicId: e.target.value })}
              className="absolute inset-0 w-full cursor-pointer opacity-0"
            >
              {!topic && (
                <option value="" disabled>
                  Elige una categoría
                </option>
              )}
              {options.map((t) => (
                <option key={t.id} value={t.id} className="bg-popover">
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            aria-expanded={showMore}
            onClick={() => setShowMore(!showMore)}
            className="min-h-11 cursor-pointer rounded-full border border-border bg-card px-4 text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            {showMore ? 'Ver menos' : 'Ver más'}
          </button>
        </div>

        {!showMore && (
          <p
            data-testid="hidden-details"
            className="text-center text-xs text-muted-foreground"
          >
            {hidden.join(' · ')}
          </p>
        )}

        {!captured && (
          <div className="space-y-4">
            {methodChoice}
            {sourceChoice}
          </div>
        )}

        {showMore && (
          <div className="space-y-4">
            {captured && (
              <>
                <Choice
                  legend="Tipo"
                  options={TYPES}
                  value={draft.type}
                  onChange={changeType}
                />
                {methodChoice}
                {sourceChoice}
              </>
            )}
            <label className="block text-xs font-medium text-muted-foreground">
              Fecha
              <input
                type="date"
                value={draft.date}
                onChange={(e) => set({ date: e.target.value })}
                className="mt-2 block w-full rounded-xl border border-input bg-background/40 px-3 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </label>
            {!captured && (
              <label className="flex min-h-10 cursor-pointer items-center gap-3 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={draft.confirmed}
                  onChange={(e) => set({ confirmed: e.target.checked })}
                  className="size-5 accent-primary"
                />
                {draft.type === 'EXPENSE' ? 'Ya está pagado' : 'Ya lo recibí'}
              </label>
            )}
          </div>
        )}

        <button
          type="submit"
          className="min-h-12 w-full cursor-pointer rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground hover:bg-primary/90"
        >
          {submitLabel}
        </button>
      </form>
    </Sheet>
  );
}
