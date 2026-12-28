import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  PiggyBank,
  Plus,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react';
import { BalanceAnchor, Expense, SavingGoal, Topic } from '../types';
import { ICON_REGISTRY } from './iconRegistry';
import CategoryBudget from './CategoryBudget';
import { DayGroups, formatDay } from './DayGroups';
import { InfoTip } from './InfoTip';
import { parseFormattedNumber } from '../lib/mathEngine';
import type { SavingsSummary } from '../lib/savingsPockets';

interface DashboardSectionProps {
  expenses: Expense[];
  allExpenses?: Expense[];
  goals: SavingGoal[];
  topics: Topic[];
  onEditTopic?: (
    id: string,
    name: string,
    type: 'INCOME' | 'EXPENSE' | 'SAVINGS' | 'BOTH',
    icon: string,
    color: string,
    monthlyLimit?: number
  ) => void;
  /** Savings as they stand today, by pocket. */
  savings: SavingsSummary;
  onNewMovement?: () => void;
  onOpenSavings?: () => void;
  formatCurrency: (amount: number, forceNoDecimals?: boolean) => string;
  privacyMode: 'real' | 'masked' | 'scaled';
  setPrivacyMode: (mode: 'real' | 'masked' | 'scaled') => void;
  privacyScale: number;
  setPrivacyScale: (scale: number) => void;
  activeMonth: string;
  setActiveMonth: (month: string) => void;
  capitalDisponible: number;
  /** Real liquid balance (bank accounts + cash) up to the active month. */
  liquidBalance?: number;
  /** Balance left over from earlier months (income minus liquid spending up to last month). */
  carryOver?: number;
  cashPool: number;
  balanceAnchor?: BalanceAnchor | null;
  onUpdateBalanceAnchor?: (
    anchor: BalanceAnchor | null
  ) => void | Promise<void>;
  totals: { ingreso: number; gasto: number; ahorro: number };
  recentTransactions: {
    id: string;
    flow: 'ingreso' | 'gasto' | 'ahorro';
    topicId: string;
    description: string;
    amount: number;
    date?: string;
  }[];
  onToggleCreditPaid?: (id: string) => void;
}

export default function DashboardSection({
  expenses,
  allExpenses,
  topics,
  onEditTopic,
  savings,
  onNewMovement,
  onOpenSavings,
  formatCurrency,
  activeMonth,
  liquidBalance,
  totals,
  carryOver = 0,
  cashPool,
  balanceAnchor = null,
  onUpdateBalanceAnchor,
  recentTransactions,
  onToggleCreditPaid,
}: DashboardSectionProps) {
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [anchorInput, setAnchorInput] = useState('');
  const [anchorDateInput, setAnchorDateInput] = useState('');
  const savingsRate =
    totals.ingreso > 0 ? Math.round((totals.ahorro / totals.ingreso) * 100) : 0;

  // Dynamic monthly execution & credit card metrics (no hardcoded pockets)
  const confirmedMonthExpenses = expenses.filter(
    (e) =>
      e.confirmed &&
      e.topicId !== 'topic_ahorros' &&
      !String(e.id || '').startsWith('exp_from_contrib_')
  );
  const historySource = (
    allExpenses && allExpenses.length > 0 ? allExpenses : expenses
  ).filter(
    (e) =>
      e.confirmed &&
      e.topicId !== 'topic_ahorros' &&
      !String(e.id || '').startsWith('exp_from_contrib_')
  );

  const budgetedTopics = topics.filter(
    (t) =>
      (t.type === 'EXPENSE' || t.type === 'BOTH') && (t.monthlyLimit || 0) > 0
  );

  const totalBudgetLimit = budgetedTopics.reduce(
    (sum, t) => sum + (t.monthlyLimit || 0),
    0
  );

  // Per-category over-budget (gastos reales fuera de lo planeado) & unspent reserve inside limits
  let overBudgetTotal = 0;
  let unspentWithinLimitsTotal = 0;
  for (const t of budgetedTopics) {
    const limit = t.monthlyLimit || 0;
    const spentInCat = confirmedMonthExpenses
      .filter((e) => e.topicId === t.id && e.source !== 'AHORROS')
      .reduce((sum, e) => sum + e.amount, 0);
    if (spentInCat > limit) {
      overBudgetTotal += spentInCat - limit;
    } else {
      unspentWithinLimitsTotal += limit - spentInCat;
    }
  }

  // Spending in categories without a limit (or whose category no longer exists) has no envelope to
  // come out of, so it reduces the free money directly. Spending funded from savings and credit
  // card payments are left out: they are not paid from this month's income.
  const budgetedIds = new Set(budgetedTopics.map((t) => t.id));
  const unbudgetedSpendMonth = confirmedMonthExpenses
    .filter(
      (e) =>
        !budgetedIds.has(e.topicId) &&
        e.topicId !== 'topic_1787580821277' &&
        e.source !== 'AHORROS'
    )
    .reduce((sum, e) => sum + e.amount, 0);

  const realConsumptionMonth = confirmedMonthExpenses
    .filter((e) => e.topicId !== 'topic_1787580821277')
    .reduce((sum, e) => sum + e.amount, 0);

  const debitAndCashMonth = confirmedMonthExpenses
    .filter(
      (e) =>
        e.source !== 'AHORROS' &&
        e.paymentMethod !== 'CREDITO' &&
        e.topicId !== 'topic_1787580821277'
    )
    .reduce((sum, e) => sum + e.amount, 0);

  const creditPurchasesMonth = confirmedMonthExpenses
    .filter(
      (e) =>
        e.paymentMethod === 'CREDITO' && e.topicId !== 'topic_1787580821277'
    )
    .reduce((sum, e) => sum + e.amount, 0);

  const tcPaymentsMonth = confirmedMonthExpenses
    .filter(
      (e) => e.source !== 'AHORROS' && e.topicId === 'topic_1787580821277'
    )
    .reduce((sum, e) => sum + e.amount, 0);

  // Disponible real para gastar (Liquidez real en cuentas y efectivo):
  // Separado de los topes planeados del mes. Solo resta movimientos que
  // realmente sacan plata de la cuenta o efectivo (Débito, Efectivo, Pagos a TC, Ahorro),
  // nunca compras con TC sin pagar ni topes completos proyectados.
  const fallbackLiquidBalance = Math.max(
    0,
    carryOver +
      totals.ingreso -
      totals.ahorro -
      debitAndCashMonth -
      tcPaymentsMonth
  );
  const disponibleRealParaGastar =
    liquidBalance !== undefined
      ? Math.max(0, liquidBalance)
      : fallbackLiquidBalance;

  const anchorMonth = balanceAnchor?.effectiveDate
    ? balanceAnchor.effectiveDate.slice(0, 7)
    : '';
  const isAnchorActiveInView = Boolean(
    balanceAnchor &&
    balanceAnchor.effectiveDate &&
    (activeMonth === 'all' || activeMonth >= anchorMonth)
  );
  const positiveCash = Math.max(0, cashPool);
  const digitalLiquidBalance = Math.max(
    0,
    disponibleRealParaGastar - positiveCash
  );
  // Used inside Topes del mes to inform planning without overwriting liquid cash:
  const projectedBudgetMargin =
    totals.ingreso -
    totals.ahorro -
    totalBudgetLimit -
    overBudgetTotal -
    unbudgetedSpendMonth;

  const openCalibration = () => {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000)
      .toISOString()
      .split('T')[0];
    setAnchorInput(String(Math.round(disponibleRealParaGastar)));
    setAnchorDateInput(balanceAnchor?.effectiveDate || yesterday);
    setIsCalibrating(true);
  };

  const handleSaveCalibration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateBalanceAnchor) return;
    const parsed = parseFormattedNumber(anchorInput);
    if (!Number.isFinite(parsed) || parsed < 0 || !anchorDateInput) return;
    await onUpdateBalanceAnchor({
      amount: Math.round(parsed),
      effectiveDate: anchorDateInput,
      cashAmount: 0,
      updatedAt: new Date().toISOString(),
    });
    setIsCalibrating(false);
  };

  const unpaidCreditPurchases = historySource.filter(
    (e) =>
      e.paymentMethod === 'CREDITO' &&
      e.topicId !== 'topic_1787580821277' &&
      !(e as Expense & { creditPaid?: boolean }).creditPaid
  );
  const unpaidCreditTotal = unpaidCreditPurchases.reduce(
    (sum, e) => sum + e.amount,
    0
  );

  const flowStyle = {
    ingreso: 'bg-income-muted text-income',
    gasto: 'bg-expense-muted text-expense',
    ahorro: 'bg-savings-muted text-savings',
  };
  const monthFlows = [
    { label: 'Gastos', value: totals.gasto, icon: ArrowUp, flow: 'gasto' },
    {
      label: 'Ingresos',
      value: totals.ingreso,
      icon: ArrowDown,
      flow: 'ingreso',
    },
    { label: 'Ahorros', value: totals.ahorro, icon: PiggyBank, flow: 'ahorro' },
  ] as const;
  const nextMaturity = savings.pockets
    .filter((p) => p.kind === 'CDT' && p.balance > 0 && p.maturityDate)
    .map((p) => p.maturityDate!)
    .sort()[0];

  return (
    <div className="space-y-8" id="dashboard_panel">
      <h1 className="sr-only">Tu panorama financiero</h1>

      {/* Balance hero */}
      <section className="flex flex-col items-center gap-5 text-center">
        <div className="flex w-full flex-col items-center">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <p className="text-sm font-medium text-muted-foreground">
              Disponible real para gastar
            </p>
            <InfoTip
              label="Más información sobre el disponible real para gastar"
              title="Disponible real para gastar"
            >
              <p>
                Es el dinero líquido real que tienes disponible hoy en cuentas y
                efectivo, separado de tus topes planeados del mes.
              </p>
              <p className="mt-2">
                {isAnchorActiveInView && balanceAnchor ? (
                  <>
                    Cálculo: Saldo calibrado (
                    {formatCurrency(balanceAnchor.amount)} al{' '}
                    {balanceAnchor.effectiveDate}) + Ingresos confirmados
                    posteriores − Gastos Débito/Efectivo, pagos a TC y ahorros
                    posteriores. Las compras con TC sin pagar no restan aquí.
                  </>
                ) : (
                  <>
                    Cálculo:{' '}
                    {carryOver > 0
                      ? `Saldo del mes anterior (${formatCurrency(carryOver)}) + `
                      : ''}
                    Ingresos ({formatCurrency(totals.ingreso)}) − Ahorro mes (
                    {formatCurrency(totals.ahorro)}) − Débito/Efectivo (
                    {formatCurrency(debitAndCashMonth)})
                    {tcPaymentsMonth > 0
                      ? ` − Pagos a TC (${formatCurrency(tcPaymentsMonth)})`
                      : ''}
                    . Las compras con TC no restan aquí hasta que las pagues.
                  </>
                )}
              </p>
            </InfoTip>
            {onUpdateBalanceAnchor && (
              <button
                type="button"
                onClick={() =>
                  isCalibrating ? setIsCalibrating(false) : openCalibration()
                }
                className="inline-flex items-center gap-1 rounded-full border border-border bg-background/60 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="size-3" />
                Calibrar saldo
              </button>
            )}
          </div>
          <p className="mt-2 text-5xl font-extrabold tracking-tight text-foreground md:text-7xl">
            {formatCurrency(disponibleRealParaGastar)}
          </p>
          {isAnchorActiveInView && balanceAnchor ? (
            <p className="mt-1 text-xs font-medium text-muted-foreground">
              {`Calibrado al ${balanceAnchor.effectiveDate} · Cuentas: ${formatCurrency(digitalLiquidBalance)} · Efectivo: ${formatCurrency(positiveCash)}`}
            </p>
          ) : carryOver > 0 ? (
            <p className="mt-1 text-xs font-medium text-muted-foreground">
              {`Incluye ${formatCurrency(carryOver)} del mes anterior`}
            </p>
          ) : null}
          {isCalibrating && onUpdateBalanceAnchor && (
            <form
              onSubmit={handleSaveCalibration}
              className="mt-4 max-w-md space-y-2.5 rounded-3xl border border-border bg-popover p-5 text-left"
            >
              <p className="text-xs font-semibold text-foreground">
                Ajustar saldo real disponible
              </p>
              <p className="text-[11px] text-muted-foreground">
                Define cuánto dinero líquido real tienes al cierre de una fecha
                de corte. Todo lo que registres después en débito, pagos TC o
                ingresos ajustará este valor automáticamente.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-medium text-muted-foreground mb-1">
                    Saldo real (COP)
                  </label>
                  <input
                    type="text"
                    value={anchorInput}
                    onChange={(e) => setAnchorInput(e.target.value)}
                    placeholder="302000"
                    className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-mono text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-medium text-muted-foreground mb-1">
                    Al cierre del día
                  </label>
                  <input
                    type="date"
                    value={anchorDateInput}
                    onChange={(e) => setAnchorDateInput(e.target.value)}
                    className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 cursor-pointer"
                >
                  Guardar saldo real
                </button>
                {balanceAnchor && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onUpdateBalanceAnchor(null);
                      setIsCalibrating(false);
                    }}
                    className="rounded-lg border border-border px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    Quitar calibración
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsCalibrating(false)}
                  className="ml-auto text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}
        </div>

        <ul className="grid w-full max-w-2xl grid-cols-3 gap-2">
          {monthFlows.map(({ label, value, icon: Icon, flow }) => (
            <li
              key={flow}
              className="flex min-w-0 flex-col items-center gap-1 rounded-3xl border border-border bg-card px-2 py-3"
            >
              <span
                className={`flex size-8 items-center justify-center rounded-full ${flowStyle[flow]}`}
              >
                <Icon className="size-4" />
              </span>
              <span className="text-xs text-muted-foreground">{label}</span>
              <span className="text-sm font-bold text-foreground md:text-lg">
                {formatCurrency(value)}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">
          Tasa de ahorro del mes:{' '}
          <span className="font-semibold text-savings">{savingsRate}%</span>
        </p>
        {onNewMovement && (
          <button
            type="button"
            onClick={onNewMovement}
            className="flex min-h-12 cursor-pointer items-center gap-2 rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Plus className="size-5" />
            Registrar gasto
          </button>
        )}
      </section>

      {savings.maturingSoon.map((p) => (
        <p
          key={p.id}
          role="status"
          className="flex items-center gap-3 rounded-3xl bg-expense-muted p-4 text-sm text-foreground"
        >
          <CalendarClock className="size-5 shrink-0 text-expense" />
          <span>
            <strong>{p.name}</strong> ({formatCurrency(p.balance)}):{' '}
            {(p.daysToMaturity ?? 0) < 0
              ? `venció el ${formatDay(p.maturityDate!)}. Decide si lo renuevas o lo retiras.`
              : p.daysToMaturity === 0
                ? 'vence hoy. Decide si lo renuevas o lo retiras.'
                : `vence en ${p.daysToMaturity} ${p.daysToMaturity === 1 ? 'día' : 'días'} (${formatDay(p.maturityDate!)}).`}
          </span>
        </p>
      ))}

      {/* Savings: how much there is and how much can be used today */}
      <section
        aria-label="Tus ahorros"
        className="rounded-3xl border border-border bg-card p-6"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Tus ahorros</h2>
          {onOpenSavings && (
            <button
              type="button"
              onClick={onOpenSavings}
              className="min-h-10 cursor-pointer rounded-full bg-muted px-4 text-sm font-semibold text-foreground"
            >
              Ver bolsillos
            </button>
          )}
        </div>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            { label: 'Ahorro total', value: savings.total, note: '' },
            {
              label: 'Disponible',
              value: savings.available,
              note: 'Lo puedes usar hoy',
            },
            {
              label: 'Guardado en CDT',
              value: savings.locked,
              note: nextMaturity ? `Vence el ${formatDay(nextMaturity)}` : '',
            },
          ].map(({ label, value, note }) => (
            <div
              key={label}
              className="flex items-baseline justify-between gap-3 sm:block"
            >
              <dt className="text-sm text-muted-foreground">
                {label}
                {note && <span className="block text-xs">{note}</span>}
              </dt>
              <dd className="text-xl font-bold text-foreground sm:mt-1 sm:text-2xl">
                {formatCurrency(value)}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Limits vs real spending, and how it was paid */}
      <section className="space-y-5 rounded-3xl border border-border bg-card p-6">
        <div className="border-b border-border pb-4">
          <div className="flex items-center gap-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Topes del mes
            </p>
            <InfoTip
              label="Más información sobre los topes del mes"
              title="Topes del mes"
            >
              Compara lo que planeaste gastar en cada categoría (los topes)
              contra lo que has gastado de verdad este mes. Lo que sobra dentro
              de los topes es tu reserva; lo que pasa de un tope es un exceso.
            </InfoTip>
          </div>
          <h2 className="mt-1 text-xl font-bold text-foreground">
            Reserva en Topes aún por Ejecutar:{' '}
            {formatCurrency(unspentWithinLimitsTotal)}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Has ejecutado {formatCurrency(realConsumptionMonth)} de{' '}
            {formatCurrency(totalBudgetLimit)} planeados · Excesos:{' '}
            <span className="font-semibold text-rose-400">
              {formatCurrency(overBudgetTotal)}
            </span>
            {totals.ingreso > 0 && (
              <>
                {' '}
                · Margen vs. ingresos del mes:{' '}
                <span
                  className={`font-semibold ${
                    projectedBudgetMargin >= 0
                      ? 'text-emerald-400'
                      : 'text-amber-400'
                  }`}
                >
                  {formatCurrency(projectedBudgetMargin)}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="min-w-0 space-y-2 rounded-2xl border border-border bg-background/50 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                💳 Compras con TC sin cruzar
                <InfoTip
                  label="Más información sobre las compras con TC sin cruzar"
                  title="Compras con TC sin cruzar"
                >
                  Suma de las compras registradas en la app con método{' '}
                  <strong>CRÉDITO</strong> que aún no se han cruzado con un
                  abono en <em>Tarjetas / Créditos</em>. Si un gasto de tarjeta
                  se registró como Débito, cámbialo a Crédito en la pestaña
                  Gastos para sumarlo aquí.
                </InfoTip>
              </span>
              <span className="font-mono text-base font-bold text-amber-400">
                {formatCurrency(unpaidCreditTotal)}
              </span>
            </div>
            {unpaidCreditPurchases.length > 0 && (
              <ul className="space-y-1 border-t border-border/60 pt-2 text-xs">
                {unpaidCreditPurchases.slice(0, 4).map((u) => (
                  <li
                    key={u.id}
                    className="flex items-center justify-between gap-2 text-muted-foreground"
                  >
                    <span className="min-w-0 truncate pr-1">
                      • {u.description} ({u.date})
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono font-semibold text-foreground">
                        {formatCurrency(u.amount)}
                      </span>
                      {onToggleCreditPaid && (
                        <button
                          type="button"
                          onClick={() => onToggleCreditPaid(u.id)}
                          aria-label={`Cruzar ${u.description}`}
                          title="Marcar esta compra como ya pagada/cruzada en la TC"
                          className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-400 transition-colors hover:bg-emerald-500/20 cursor-pointer"
                        >
                          Cruzar
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="min-w-0 space-y-2 rounded-2xl border border-border bg-background/50 p-4">
            <p className="text-sm font-bold text-foreground">
              Cómo pagaste este mes
            </p>
            <dl className="space-y-1.5 text-sm">
              {[
                ['Débito / Efectivo', debitAndCashMonth, 'text-emerald-400'],
                [
                  'Compras con tarjeta de crédito',
                  creditPurchasesMonth,
                  'text-amber-400',
                ],
                ['Pagos a tarjetas', tcPaymentsMonth, 'text-cyan-400'],
              ].map(([label, value, color]) => (
                <div
                  key={label as string}
                  className="flex items-center justify-between gap-2"
                >
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className={`font-mono font-semibold ${color}`}>
                    {formatCurrency(value as number)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-5">
        {/* Budget by category */}
        <section className="min-w-0 lg:col-span-3">
          <h2 className="mb-4 flex items-center gap-1.5 text-lg font-bold">
            Presupuesto por categoría
            <InfoTip
              label="Más información sobre el presupuesto por categoría"
              title="Presupuesto por categoría"
            >
              En cada categoría ves tu <strong>Gasto del Mes</strong> frente al{' '}
              <strong>Tope Actual</strong> y tu{' '}
              <strong>Promedio Mensual Real</strong>. Si tu promedio histórico
              cambia frente al tope, puedes actualizarlo con 1 clic para saber
              cuánto reservar cada mes.
            </InfoTip>
          </h2>
          <CategoryBudget
            expenses={confirmedMonthExpenses}
            allExpenses={historySource}
            topics={topics}
            onEditTopic={onEditTopic}
            formatCurrency={formatCurrency}
          />
        </section>

        {/* Recent */}
        <section className="min-w-0 lg:col-span-2">
          <h2 className="mb-4 text-lg font-bold">Movimientos recientes</h2>
          <DayGroups
            items={recentTransactions}
            getDate={(t) => t.date ?? ''}
            renderItem={(t) => {
              const cat = topics.find((topic) => topic.id === t.topicId);
              const CatIcon = ICON_REGISTRY[cat?.icon || 'Wallet'] || Wallet;
              return (
                <div className="flex items-center gap-3 py-3">
                  <span
                    className={`flex size-11 shrink-0 items-center justify-center rounded-full ${flowStyle[t.flow]}`}
                  >
                    <CatIcon className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      {cat?.name || 'Otro'}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {t.description}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1.5 text-sm font-bold ${
                      t.flow === 'ingreso'
                        ? 'bg-income-muted text-income'
                        : 'bg-muted text-foreground'
                    }`}
                  >
                    {t.flow === 'ingreso' ? '+' : '−'}
                    {formatCurrency(t.amount)}
                  </span>
                </div>
              );
            }}
          />
        </section>
      </div>
    </div>
  );
}
