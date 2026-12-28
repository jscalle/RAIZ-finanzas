import React, { useState } from 'react';
import {
  ArrowDownCircle,
  ArrowRightLeft,
  ArrowUpCircle,
  Landmark,
  Pencil,
  Plus,
  Scale,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { formatDay } from './DayGroups';
import { SavingGoal, SavingsMovement, SavingsPocket } from '../types';
import { parseFormattedNumber } from '../lib/mathEngine';
import {
  DEFAULT_POCKET_ID,
  PocketBalance,
  SavingsSummary,
  localToday,
  reconcileAmount,
} from '../lib/savingsPockets';

type MovementType = SavingsMovement['type'];

interface SavingsPocketsProps {
  summary: SavingsSummary;
  movements: SavingsMovement[];
  goals: SavingGoal[];
  onDeposit: () => void;
  onSavePocket: (pocket: SavingsPocket) => void;
  onDeletePocket: (id: string) => void;
  onAddMovement: (movement: Omit<SavingsMovement, 'id'>) => void;
  onDeleteMovement: (id: string) => void;
  formatCurrency: (amount: number) => string;
}

const MOVEMENT_COPY: Record<
  MovementType,
  { action: string; title: string; hint: string }
> = {
  TRANSFER: {
    action: 'Mover',
    title: 'Mover entre bolsillos',
    hint: 'La plata cambia de lugar. El total ahorrado no cambia.',
  },
  WITHDRAWAL: {
    action: 'Retirar',
    title: 'Retirar del ahorro',
    hint: 'Vuelve a tu saldo disponible. No se cuenta como gasto.',
  },
  ADJUSTMENT: {
    action: 'Cuadrar',
    title: 'Cuadrar con el saldo real',
    hint: 'Escribe lo que dice el banco. La diferencia queda registrada.',
  },
};

const MOVEMENT_ICON = {
  TRANSFER: ArrowRightLeft,
  WITHDRAWAL: ArrowUpCircle,
  ADJUSTMENT: Scale,
};

const fieldClass =
  'w-full rounded-xl border border-input bg-background/40 px-3 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none';
const labelClass = 'mb-1.5 block text-xs font-medium text-muted-foreground';

function maturityText(pocket: PocketBalance): string {
  if (pocket.daysToMaturity === undefined) return '';
  if (pocket.daysToMaturity < 0)
    return `Venció el ${formatDay(pocket.maturityDate!)}`;
  if (pocket.daysToMaturity === 0) return 'Vence hoy';
  return `Vence el ${formatDay(pocket.maturityDate!)}`;
}

function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-md sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-border bg-popover p-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] sm:rounded-3xl"
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-foreground">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex size-10 cursor-pointer items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function MovementForm({
  type,
  summary,
  onSubmit,
  formatCurrency,
}: {
  type: MovementType;
  summary: SavingsSummary;
  onSubmit: (movement: Omit<SavingsMovement, 'id'>) => void;
  formatCurrency: (amount: number) => string;
}) {
  const { pockets } = summary;
  const [pocketId, setPocketId] = useState(pockets[0].id);
  const [toId, setToId] = useState(pockets[1]?.id ?? '');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(localToday());
  const [reason, setReason] = useState('');
  const [person, setPerson] = useState('');
  const [error, setError] = useState('');

  const pocket = pockets.find((p) => p.id === pocketId) ?? pockets[0];
  const isAdjustment = type === 'ADJUSTMENT';
  const typed = amount.trim() !== '';
  const difference = reconcileAmount(
    pocket.balance,
    parseFormattedNumber(amount)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseFormattedNumber(amount);
    if (!typed || value < 0 || (!isAdjustment && value === 0)) {
      setError('Escribe un monto válido.');
      return;
    }
    if (!date) {
      setError('Elige una fecha.');
      return;
    }
    const common = {
      type,
      date,
      ...(person.trim() ? { person: person.trim() } : {}),
    };
    if (isAdjustment) {
      if (difference === 0) {
        setError('El saldo ya coincide. No hay nada que ajustar.');
        return;
      }
      onSubmit({
        ...common,
        amount: difference,
        toPocketId: pocket.id,
        reason: reason.trim() || 'Cuadre con el saldo real',
      });
      return;
    }
    if (value > pocket.balance) {
      setError(
        `"${pocket.name}" solo tiene ${formatCurrency(pocket.balance)}.`
      );
      return;
    }
    if (type === 'TRANSFER') {
      if (!toId || toId === pocket.id) {
        setError('Elige un bolsillo de destino diferente.');
        return;
      }
      onSubmit({
        ...common,
        amount: value,
        fromPocketId: pocket.id,
        toPocketId: toId,
        reason: reason.trim() || 'Movimiento entre bolsillos',
      });
      return;
    }
    if (!reason.trim()) {
      setError('Escribe para qué se retira.');
      return;
    }
    onSubmit({
      ...common,
      amount: value,
      fromPocketId: pocket.id,
      reason: reason.trim(),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {MOVEMENT_COPY[type].hint}
      </p>
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-expense-muted px-3 py-2 text-sm text-expense"
        >
          {error}
        </p>
      )}
      <div>
        <label htmlFor="svm_pocket" className={labelClass}>
          {type === 'TRANSFER' ? 'Desde' : 'Bolsillo'}
        </label>
        <select
          id="svm_pocket"
          value={pocketId}
          onChange={(e) => setPocketId(e.target.value)}
          className={fieldClass}
        >
          {pockets.map((p) => (
            <option key={p.id} value={p.id} className="bg-popover">
              {p.name} · {formatCurrency(p.balance)}
            </option>
          ))}
        </select>
      </div>
      {type === 'TRANSFER' && (
        <div>
          <label htmlFor="svm_to" className={labelClass}>
            Hacia
          </label>
          <select
            id="svm_to"
            value={toId}
            onChange={(e) => setToId(e.target.value)}
            className={fieldClass}
          >
            {pockets.map((p) => (
              <option key={p.id} value={p.id} className="bg-popover">
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="svm_amount" className={labelClass}>
            {isAdjustment ? 'Saldo real' : 'Monto'}
          </label>
          <input
            id="svm_amount"
            type="text"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            className={fieldClass}
          />
        </div>
        <div>
          <label htmlFor="svm_date" className={labelClass}>
            Fecha
          </label>
          <input
            id="svm_date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={fieldClass}
          />
        </div>
      </div>
      {isAdjustment && typed && difference !== 0 && (
        <p className="text-sm text-muted-foreground">
          Se registrará un ajuste de{' '}
          <strong className="text-foreground">
            {difference > 0 ? '+' : '−'}
            {formatCurrency(Math.abs(difference))}
          </strong>
        </p>
      )}
      <div>
        <label htmlFor="svm_reason" className={labelClass}>
          Motivo{type === 'WITHDRAWAL' ? '' : ' (opcional)'}
        </label>
        <input
          id="svm_reason"
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className={fieldClass}
        />
      </div>
      <div>
        <label htmlFor="svm_person" className={labelClass}>
          Quién lo hizo (opcional)
        </label>
        <input
          id="svm_person"
          type="text"
          value={person}
          onChange={(e) => setPerson(e.target.value)}
          className={fieldClass}
        />
      </div>
      <button
        type="submit"
        className="w-full cursor-pointer rounded-full bg-primary px-4 py-3 text-sm font-bold text-primary-foreground hover:bg-primary/90"
      >
        Guardar
      </button>
    </form>
  );
}

function PocketForm({
  pocket,
  goals,
  onSubmit,
  onDelete,
}: {
  pocket: PocketBalance | null;
  goals: SavingGoal[];
  onSubmit: (pocket: SavingsPocket) => void;
  onDelete?: () => void;
}) {
  const isDefault = pocket?.id === DEFAULT_POCKET_ID;
  const [name, setName] = useState(pocket?.name ?? '');
  const [kind, setKind] = useState<SavingsPocket['kind']>(
    pocket?.kind ?? 'LIQUID'
  );
  const [entity, setEntity] = useState(pocket?.entity ?? '');
  const [owner, setOwner] = useState(pocket?.owner ?? '');
  const [goalId, setGoalId] = useState(
    pocket ? (pocket.goalId ?? '') : (goals[0]?.id ?? '')
  );
  const [maturityDate, setMaturityDate] = useState(pocket?.maturityDate ?? '');
  const [rate, setRate] = useState(
    pocket?.annualRate ? String(pocket.annualRate).replace('.', ',') : ''
  );
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Escribe un nombre.');
      return;
    }
    if (kind === 'CDT' && !maturityDate) {
      setError('Escribe cuándo vence el CDT.');
      return;
    }
    const annualRate = parseFormattedNumber(rate);
    onSubmit({
      id: pocket?.id ?? `pocket_${Date.now()}`,
      name: name.trim(),
      kind,
      ...(entity.trim() ? { entity: entity.trim() } : {}),
      ...(owner.trim() ? { owner: owner.trim() } : {}),
      ...(goalId ? { goalId } : {}),
      ...(kind === 'CDT' ? { maturityDate } : {}),
      ...(kind === 'CDT' && annualRate > 0 ? { annualRate } : {}),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-expense-muted px-3 py-2 text-sm text-expense"
        >
          {error}
        </p>
      )}
      <div>
        <label htmlFor="pkt_name" className={labelClass}>
          Nombre
        </label>
        <input
          id="pkt_name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={fieldClass}
        />
      </div>
      {!isDefault && (
        <div>
          <label htmlFor="pkt_kind" className={labelClass}>
            Tipo
          </label>
          <select
            id="pkt_kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as SavingsPocket['kind'])}
            className={fieldClass}
          >
            <option value="LIQUID" className="bg-popover">
              Disponible en cualquier momento
            </option>
            <option value="CDT" className="bg-popover">
              CDT (guardado hasta una fecha)
            </option>
          </select>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="pkt_entity" className={labelClass}>
            Entidad
          </label>
          <input
            id="pkt_entity"
            type="text"
            value={entity}
            onChange={(e) => setEntity(e.target.value)}
            placeholder="Banco"
            className={fieldClass}
          />
        </div>
        <div>
          <label htmlFor="pkt_owner" className={labelClass}>
            Responsable
          </label>
          <input
            id="pkt_owner"
            type="text"
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
            className={fieldClass}
          />
        </div>
      </div>
      {kind === 'CDT' && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="pkt_maturity" className={labelClass}>
              Vence
            </label>
            <input
              id="pkt_maturity"
              type="date"
              value={maturityDate}
              onChange={(e) => setMaturityDate(e.target.value)}
              className={fieldClass}
            />
          </div>
          <div>
            <label htmlFor="pkt_rate" className={labelClass}>
              Tasa anual % (opcional)
            </label>
            <input
              id="pkt_rate"
              type="text"
              inputMode="decimal"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              className={fieldClass}
            />
          </div>
        </div>
      )}
      <div>
        <label htmlFor="pkt_goal" className={labelClass}>
          Meta
        </label>
        <select
          id="pkt_goal"
          value={goalId}
          onChange={(e) => setGoalId(e.target.value)}
          className={fieldClass}
        >
          <option value="" className="bg-popover">
            Sin meta
          </option>
          {goals.map((g) => (
            <option key={g.id} value={g.id} className="bg-popover">
              {g.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex gap-3">
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="cursor-pointer rounded-full bg-expense-muted px-4 py-3 text-sm font-semibold text-expense"
          >
            Eliminar
          </button>
        )}
        <button
          type="submit"
          className="flex-1 cursor-pointer rounded-full bg-primary px-4 py-3 text-sm font-bold text-primary-foreground hover:bg-primary/90"
        >
          Guardar bolsillo
        </button>
      </div>
    </form>
  );
}

export function SavingsPockets({
  summary,
  movements,
  goals,
  onDeposit,
  onSavePocket,
  onDeletePocket,
  onAddMovement,
  onDeleteMovement,
  formatCurrency,
}: SavingsPocketsProps) {
  const [movementType, setMovementType] = useState<MovementType | null>(null);
  const [pocketForm, setPocketForm] = useState<{
    pocket: PocketBalance | null;
  } | null>(null);
  const pocketName = (id?: string) =>
    summary.pockets.find((p) => p.id === id)?.name ?? 'Fondo';

  const actions = [
    { label: 'Depositar', icon: ArrowDownCircle, run: onDeposit, off: false },
    {
      label: 'Mover',
      icon: ArrowRightLeft,
      run: () => setMovementType('TRANSFER'),
      off: summary.pockets.length < 2,
    },
    {
      label: 'Retirar',
      icon: ArrowUpCircle,
      run: () => setMovementType('WITHDRAWAL'),
      off: false,
    },
    {
      label: 'Cuadrar',
      icon: Scale,
      run: () => setMovementType('ADJUSTMENT'),
      off: false,
    },
  ];

  return (
    <div className="space-y-8">
      <section className="flex flex-col items-center gap-3 pt-2 text-center">
        <p className="text-sm text-muted-foreground">Ahorro total</p>
        <p className="text-5xl font-extrabold tracking-tight text-foreground md:text-6xl">
          {formatCurrency(summary.total)}
        </p>
        <div className="flex flex-wrap justify-center gap-2 text-sm">
          <span className="rounded-full border border-border bg-card px-3 py-1.5">
            <span className="text-muted-foreground">Disponible</span>{' '}
            <strong>{formatCurrency(summary.available)}</strong>
          </span>
          <span className="rounded-full border border-border bg-card px-3 py-1.5">
            <span className="text-muted-foreground">Guardado en CDT</span>{' '}
            <strong>{formatCurrency(summary.locked)}</strong>
          </span>
        </div>
        <div className="mt-3 grid w-full max-w-md grid-cols-4 gap-2">
          {actions.map(({ label, icon: Icon, run, off }) => (
            <button
              key={label}
              type="button"
              onClick={run}
              disabled={off}
              title={off ? 'Crea otro bolsillo para mover plata' : undefined}
              className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl py-2 text-xs font-semibold text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span className="flex size-12 items-center justify-center rounded-full border border-border bg-card text-savings">
                <Icon className="size-5" />
              </span>
              {label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-foreground">Bolsillos</h3>
          <button
            type="button"
            onClick={() => setPocketForm({ pocket: null })}
            className="flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground"
          >
            <Plus className="size-4" />
            Nuevo bolsillo
          </button>
        </div>
        <ul className="space-y-2">
          {summary.pockets.map((p) => {
            const Icon = p.kind === 'CDT' ? Landmark : Wallet;
            const goal = goals.find((g) => g.id === p.goalId);
            const details = [
              p.entity,
              p.owner && `Responsable: ${p.owner}`,
              goal && `Meta: ${goal.name}`,
              maturityText(p),
              p.annualRate && `${String(p.annualRate).replace('.', ',')}% E.A.`,
            ].filter(Boolean);
            return (
              <li
                key={p.id}
                className="flex items-center gap-3 rounded-3xl border border-border bg-card p-4"
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-savings-muted text-savings">
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <p className="font-semibold text-foreground">{p.name}</p>
                    <p className="font-bold text-foreground">
                      {formatCurrency(p.balance)}
                    </p>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {details.join(' · ') || 'Disponible en cualquier momento'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPocketForm({ pocket: p })}
                  aria-label={`Editar bolsillo ${p.name}`}
                  className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <Pencil className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {movements.length > 0 && (
        <section>
          <h3 className="mb-3 text-lg font-bold text-foreground">
            Movimientos entre bolsillos
          </h3>
          <ul className="divide-y divide-border rounded-3xl border border-border bg-card">
            {movements.map((m) => {
              const Icon = MOVEMENT_ICON[m.type];
              const route =
                m.type === 'TRANSFER'
                  ? `${pocketName(m.fromPocketId)} → ${pocketName(m.toPocketId)}`
                  : m.type === 'WITHDRAWAL'
                    ? `${pocketName(m.fromPocketId)} → Saldo disponible`
                    : `Ajuste en ${pocketName(m.toPocketId)}`;
              const sign =
                m.type === 'TRANSFER'
                  ? ''
                  : m.type === 'WITHDRAWAL' || m.amount < 0
                    ? '−'
                    : '+';
              return (
                <li key={m.id} className="flex items-center gap-3 p-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                      <p className="font-semibold text-foreground">
                        {m.reason}
                      </p>
                      <p className="font-bold text-foreground">
                        {sign}
                        {formatCurrency(Math.abs(m.amount))}
                      </p>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {[route, formatDay(m.date), m.person]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        window.confirm(
                          '¿Eliminar este movimiento? Los saldos vuelven a como estaban antes.'
                        )
                      ) {
                        onDeleteMovement(m.id);
                      }
                    }}
                    aria-label={`Eliminar movimiento ${m.reason}`}
                    className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-expense"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {movementType && (
        <Sheet
          title={MOVEMENT_COPY[movementType].title}
          onClose={() => setMovementType(null)}
        >
          <MovementForm
            type={movementType}
            summary={summary}
            onSubmit={(movement) => {
              onAddMovement(movement);
              setMovementType(null);
            }}
            formatCurrency={formatCurrency}
          />
        </Sheet>
      )}

      {pocketForm && (
        <Sheet
          title={pocketForm.pocket ? 'Editar bolsillo' : 'Nuevo bolsillo'}
          onClose={() => setPocketForm(null)}
        >
          <PocketForm
            pocket={pocketForm.pocket}
            goals={goals}
            onSubmit={(pocket) => {
              onSavePocket(pocket);
              setPocketForm(null);
            }}
            onDelete={
              pocketForm.pocket && pocketForm.pocket.id !== DEFAULT_POCKET_ID
                ? () => {
                    onDeletePocket(pocketForm.pocket!.id);
                    setPocketForm(null);
                  }
                : undefined
            }
          />
        </Sheet>
      )}
    </div>
  );
}
