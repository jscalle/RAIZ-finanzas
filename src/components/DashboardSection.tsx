import React, { useState } from 'react';
import { Circle, Plus, SlidersHorizontal, Wallet } from 'lucide-react';
import { BalanceAnchor, Expense, SavingGoal, Topic } from '../types';
import { ICON_REGISTRY } from './iconRegistry';
import CategoryBudget from './CategoryBudget';
import { InfoTip } from './InfoTip';
import { parseFormattedNumber } from '../lib/mathEngine';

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
  startingSavings: number;
  totalContributions: number;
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
  onUpdateBalanceAnchor?: (anchor: BalanceAnchor | null) => void | Promise<void>;
  totals: { ingreso: number; gasto: number; ahorro: number };
  recentTransactions: {
    id: string;
    flow: 'ingreso' | 'gasto' | 'ahorro';
    topicId: string;
    description: string;
    amount: number;
  }[];
  onToggleCreditPaid?: (id: string) => void;
}

export default function DashboardSection({
  expenses,
  allExpenses,
  topics,
  onEditTopic,
  startingSavings,
  totalContributions,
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
  const expensesFromSavings = (
    allExpenses && allExpenses.length > 0 ? allExpenses : expenses
  )
    .filter((e) => e.confirmed && e.source === 'AHORROS')
    .reduce((sum, e) => sum + e.amount, 0);
  const fallbackSavingsFromExpenses = (
    allExpenses && allExpenses.length > 0 ? allExpenses : expenses
  )
    .filter(
      (e) =>
        e.confirmed &&
        (e.topicId === 'topic_ahorros' ||
          String(e.id || '').startsWith('exp_from_contrib_'))
    )
    .reduce((sum, e) => sum + e.amount, 0);
  const effectiveContributions =
    totalContributions > 0 ? totalContributions : fallbackSavingsFromExpenses;
  const totalSavingsPool = Math.max(
    0,
    startingSavings + effectiveContributions - expensesFromSavings
  );
  const maxFlow = Math.max(totals.ingreso, totals.gasto, totals.ahorro, 1);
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
    totals.ingreso - totals.ahorro - totalBudgetLimit - overBudgetTotal - unbudgetedSpendMonth;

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

  // Helper mappings
  const flowToken = {
    ingreso: {
      bg: 'bg-income',
      text: 'text-income',
      bar: 'bg-income',
      soft: 'bg-income-muted',
    },
    gasto: {
      bg: 'bg-expense',
      text: 'text-expense',
      bar: 'bg-expense',
      soft: 'bg-expense-muted',
    },
    ahorro: {
      bg: 'bg-savings',
      text: 'text-savings',
      bar: 'bg-savings',
      soft: 'bg-savings-muted',
    },
  };

  const flowMeta = {
    ingreso: { label: 'Ingreso', icon: 'TrendingUp' },
    gasto: { label: 'Gasto', icon: 'TrendingDown' },
    ahorro: { label: 'Ahorro', icon: 'PiggyBank' },
  };

  return (
    <div className="space-y-8" id="dashboard_panel">
      {/* Privacy and Control Panel */}
      <div className="bg-card border border-border rounded-2xl p-5 space-y-4 hidden">
        {/* Hiding old settings bar logic since it might be requested, keeping it as placeholder */}
      </div>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            Dashboard del mes
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight md:text-4xl">
            Tu panorama financiero
          </h1>
        </div>
        <button className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90">
          <Plus className="size-4" />
          Nuevo movimiento
        </button>
      </header>

      {/* Balance hero */}
      <section className="rounded-3xl border border-border bg-card p-6 md:p-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-medium text-emerald-400">
                Disponible real para gastar
              </p>
              <InfoTip
                label="Más información sobre el disponible real para gastar"
                title="Disponible real para gastar"
              >
                <p>
                  Es el dinero líquido real que tienes disponible hoy en cuentas
                  y efectivo, separado de tus topes planeados del mes.
                </p>
                <p className="mt-2">
                  {isAnchorActiveInView && balanceAnchor ? (
                    <>
                      Cálculo: Saldo calibrado ({formatCurrency(balanceAnchor.amount)}{' '}
                      al {balanceAnchor.effectiveDate}) + Ingresos confirmados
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
            <p className="mt-1 font-display text-5xl font-bold tracking-tight text-foreground">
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
                className="mt-3 rounded-2xl border border-border bg-background/80 p-3.5 space-y-2.5 max-w-md"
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
            <p className="mt-1 text-xs text-muted-foreground">
              Ahorro en metas:{' '}
              <span className="font-mono font-semibold text-savings">
                {formatCurrency(totalSavingsPool)}
              </span>{' '}
              · Tasa de ahorro:{' '}
              <span className="font-semibold text-savings">{savingsRate}%</span>
            </p>
          </div>

          <div className="flex min-w-56 flex-1 flex-col gap-3">
            {(['ingreso', 'gasto', 'ahorro'] as const).map((f) => (
              <div key={f}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-1.5 font-medium">
                    <span
                      className={`size-2.5 rounded-full ${flowToken[f].bg}`}
                    />
                    {flowMeta[f].label}s
                  </span>
                  <span className="font-mono text-foreground">
                    {formatCurrency(totals[f])}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full ${flowToken[f].bar}`}
                    style={{ width: `${(totals[f] / maxFlow) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Flow cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {(['ingreso', 'gasto', 'ahorro'] as const).map((f) => {
          const IconComp = ICON_REGISTRY[flowMeta[f].icon] || Circle;
          return (
            <div
              key={f}
              className="rounded-2xl border border-border bg-card p-5"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex size-9 items-center justify-center rounded-xl ${flowToken[f].soft} ${flowToken[f].text}`}
                >
                  <IconComp className="size-4.5" />
                </span>
                <span className="text-sm font-medium text-muted-foreground">
                  {flowMeta[f].label}s
                </span>
              </div>
              <p
                className={`mt-4 font-display text-2xl font-bold ${flowToken[f].text}`}
              >
                {formatCurrency(totals[f])}
              </p>
            </div>
          );
        })}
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
          <h2 className="mt-1 font-display text-xl font-bold text-foreground">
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
          <h2 className="mb-4 flex items-center gap-1.5 font-display text-lg font-bold">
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
          <h2 className="mb-4 font-display text-lg font-bold">
            Movimientos recientes
          </h2>
          <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
            {recentTransactions.map((t) => {
              const cat = topics.find((topic) => topic.id === t.topicId);
              const CatIcon = ICON_REGISTRY[cat?.icon || 'Wallet'] || Wallet;
              return (
                <li key={t.id} className="flex items-center gap-3 px-4 py-3">
                  <span
                    className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${flowToken[t.flow].soft} ${flowToken[t.flow].text}`}
                  >
                    <CatIcon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {cat?.name || 'Otro'}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {t.description}
                    </p>
                  </div>
                  <span
                    className={`font-mono text-sm font-semibold ${flowToken[t.flow].text}`}
                  >
                    {t.flow === 'ingreso' ? '+' : '−'}
                    {formatCurrency(t.amount)}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
