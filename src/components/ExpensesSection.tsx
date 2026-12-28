import React, { useState } from 'react';
import CategoryDonut from './CategoryDonut';
import DayFilterBar, { formatShortDayLabel } from './DayFilterBar';
import {
  AlertCircle,
  Banknote,
  Briefcase,
  CheckCircle,
  Clock,
  CreditCard,
  Filter,
  Landmark,
  Link2,
  MessageSquare,
  MinusCircle,
  Pencil,
  PiggyBank,
  Plus,
  Shapes,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Unlink,
  X,
} from 'lucide-react';
import { Expense, Topic } from '../types';
import { renderIcon } from './renderIcon';
import { expensesByCategory } from '../lib/mathEngine';
import { localToday } from '../lib/savingsPockets';
import { MovementDraft, MovementForm } from './MovementForm';
import { DayGroups, formatDay } from './DayGroups';
import { IconChip } from './IconChip';
import { InfoTip } from './InfoTip';

interface ExpensesSectionProps {
  expenses: Expense[];
  topics: Topic[];
  onAddExpense: (
    description: string,
    amount: number,
    topicId: string,
    date: string,
    source: 'INGRESOS' | 'AHORROS',
    confirmed: boolean,
    paymentMethod: 'DEBITO' | 'CREDITO' | 'EFECTIVO'
  ) => void;
  onEditExpense: (
    id: string,
    description: string,
    amount: number,
    topicId: string,
    date: string,
    source: 'INGRESOS' | 'AHORROS',
    confirmed: boolean,
    paymentMethod: 'DEBITO' | 'CREDITO' | 'EFECTIVO'
  ) => void;
  onToggleConfirmExpense: (id: string) => void;
  onToggleCreditPaid?: (id: string) => void;
  onDeleteExpense: (id: string) => void;
  formatCurrency: (amount: number, forceNoDecimals?: boolean) => string;
  activeMonth?: string;
}

const PAYMENT_CHIP = {
  DEBITO: {
    icon: Landmark,
    tone: 'cyan',
    label: 'Débito',
    detail: 'Salió directamente de la cuenta.',
  },
  CREDITO: {
    icon: CreditCard,
    tone: 'amber',
    label: 'Crédito',
    detail: 'Compra con tarjeta de crédito.',
  },
  EFECTIVO: {
    icon: Banknote,
    tone: 'green',
    label: 'Efectivo',
    detail: 'Se pagó con efectivo en mano.',
  },
} as const;

const SOURCE_CHIP = {
  INGRESOS: {
    icon: TrendingUp,
    tone: 'cyan',
    label: 'Ingresos',
    detail: 'Se paga con los ingresos corrientes.',
  },
  AHORROS: {
    icon: PiggyBank,
    tone: 'pink',
    label: 'Ahorros',
    detail: 'Se paga con la plata ahorrada.',
  },
} as const;

const renderReconciliationBadge = (status?: string, source?: string) => {
  if (status === 'VERIFIED') {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 text-[9px] font-bold uppercase whitespace-nowrap">
        <CheckCircle className="h-2.5 w-2.5" />
        Verificado Gmail
      </span>
    );
  }
  if (source === 'SMS_PUSH' || source === 'GMAIL') {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-purple-500/10 text-purple-400 text-[9px] font-bold uppercase whitespace-nowrap">
        <MessageSquare className="h-2.5 w-2.5" />
        Capturado SMS/Push
      </span>
    );
  }
  if (status === 'PENDING') {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-400 text-[9px] font-bold uppercase whitespace-nowrap">
        <Clock className="h-2.5 w-2.5" />
        Pendiente
      </span>
    );
  }
  return null;
};

export default function ExpensesSection({
  expenses,
  topics,
  onAddExpense,
  onEditExpense,
  onToggleConfirmExpense,
  onToggleCreditPaid,
  onDeleteExpense,
  formatCurrency,
  activeMonth,
}: ExpensesSectionProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [selectedExpenseDetail, setSelectedExpenseDetail] =
    useState<Expense | null>(null);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [rawSelectedDate, setSelectedDate] = useState<string>('');
  const [error, setError] = useState('');

  const selectedDate =
    rawSelectedDate &&
    activeMonth &&
    activeMonth !== 'all' &&
    !rawSelectedDate.startsWith(activeMonth)
      ? ''
      : rawSelectedDate;

  const expenseTopics = topics.filter(
    (t) => t.type === 'EXPENSE' || t.type === 'BOTH'
  );

  const handleSubmit = (draft: MovementDraft) => {
    const { description, amount, topicId, date, source, confirmed } = draft;
    const method = draft.method === 'DIGITAL' ? 'DEBITO' : draft.method;
    const values = [
      description,
      amount,
      topicId,
      date,
      source,
      confirmed,
      method,
    ] as const;
    if (editingExpense) onEditExpense(editingExpense.id, ...values);
    else onAddExpense(...values);
    setIsModalOpen(false);
    setEditingExpense(null);
  };

  const handleDeleteExpense = (id: string) => {
    try {
      onDeleteExpense(id);
      setError('');
    } catch (err) {
      setError(
        (err instanceof Error && err.message) || 'Error al eliminar el gasto'
      );
    }
  };

  const handleToggleConfirmExpense = (id: string) => {
    try {
      onToggleConfirmExpense(id);
      setError('');
    } catch (err) {
      setError(
        (err instanceof Error && err.message) || 'Error al actualizar el estado'
      );
    }
  };

  const handleOpenAdd = () => {
    if (expenseTopics.length === 0) {
      alert(
        "Primero crea un tópico de tipo 'Gasto' o 'Ambos' en la pestaña Configuración."
      );
      return;
    }
    setEditingExpense(null);
    setError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (exp: Expense) => {
    setEditingExpense(exp);
    setError('');
    setIsModalOpen(true);
  };

  // Filter out internal savings transfers (already shown in Metas de Ahorro)
  const visibleExpenses = expenses.filter(
    (e) =>
      e.topicId !== 'topic_ahorros' &&
      !String(e.id || '').startsWith('exp_from_contrib_')
  );

  // Separate real consumption from credit card payments so numbers match Dashboard 100%
  const consumptionExpenses = visibleExpenses.filter(
    (e) => e.topicId !== 'topic_1787580821277'
  );
  const tcPaymentExpenses = visibleExpenses.filter(
    (e) => e.topicId === 'topic_1787580821277'
  );

  const totalConsumption = consumptionExpenses
    .filter((e) => e.confirmed)
    .reduce((sum, exp) => sum + exp.amount, 0);
  const totalTcPayments = tcPaymentExpenses
    .filter((e) => e.confirmed)
    .reduce((sum, exp) => sum + exp.amount, 0);
  const totalAllOutflows = totalConsumption + totalTcPayments;

  const { slices: categorySlices, total: categoryTotal } = expensesByCategory(
    consumptionExpenses.filter((e) => e.confirmed),
    topics
  );

  // Day filter options
  const countByDate = new Map<string, number>();
  for (const exp of visibleExpenses) {
    if (exp.date) {
      countByDate.set(exp.date, (countByDate.get(exp.date) ?? 0) + 1);
    }
  }
  const availableDates = Array.from(countByDate.keys()).sort((a, b) =>
    b.localeCompare(a)
  );

  const dateFilteredExpenses = selectedDate
    ? visibleExpenses.filter((e) => e.date === selectedDate)
    : visibleExpenses;

  // Category filter options: all expense topics plus any other topic referenced in this period
  const countByTopic = new Map<string, number>();
  for (const exp of dateFilteredExpenses) {
    countByTopic.set(exp.topicId, (countByTopic.get(exp.topicId) ?? 0) + 1);
  }
  const filterTopicsMap = new Map<string, Topic>();
  for (const t of expenseTopics) {
    filterTopicsMap.set(t.id, t);
  }
  for (const exp of visibleExpenses) {
    if (!filterTopicsMap.has(exp.topicId)) {
      const existing = topics.find((t) => t.id === exp.topicId);
      if (existing) filterTopicsMap.set(existing.id, existing);
    }
  }
  const filterTopics = Array.from(filterTopicsMap.values());
  const chipTopics = filterTopics.filter(
    (t) => (countByTopic.get(t.id) ?? 0) > 0 || t.id === selectedCategoryId
  );

  const filteredVisibleExpenses =
    selectedCategoryId === 'ALL'
      ? dateFilteredExpenses
      : dateFilteredExpenses.filter((e) => e.topicId === selectedCategoryId);
  const selectedCategoryTopic =
    selectedCategoryId === 'ALL'
      ? null
      : filterTopicsMap.get(selectedCategoryId) || null;
  const filteredTotalAmount = filteredVisibleExpenses
    .filter((e) => e.confirmed)
    .reduce((sum, exp) => sum + exp.amount, 0);

  return (
    <div
      className="space-y-8"
      id="expenses_panel"
    >
      {error && !isModalOpen && (
        <div className="p-4 bg-rose-500/10 text-rose-400 rounded-lg text-sm border border-rose-500/20 flex items-center gap-3">
          <AlertCircle className="h-5 w-5 flex-shrink-0" />
          <span>{error}</span>
          <button
            onClick={() => setError('')}
            className="ml-auto text-rose-400/80 hover:text-rose-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-light text-foreground flex items-center gap-2">
            <MinusCircle className="h-5 w-5 text-rose-400" />
            Control de Gastos
            <InfoTip
              label="Más información sobre el control de gastos"
              title="Control de Gastos"
            >
              Reconcilia tus desembolsos, seleccionando si pagas con Débito,
              Crédito o Efectivo Físico, y cruza su origen entre ingresos
              corrientes o ahorros acumulados.
            </InfoTip>
          </h2>
        </div>
        <button
          onClick={handleOpenAdd}
          className="w-full sm:w-auto px-4 py-2 text-sm font-bold text-primary-foreground bg-primary hover:bg-primary/90 rounded-full transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          id="btn_add_expense"
        >
          <Plus className="h-4 w-4" />
          Registrar Gasto
        </button>
      </div>

      {/* Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-3xl border border-border bg-card p-5">
          <span className="block text-[10px] text-rose-400 uppercase tracking-widest font-bold">
            Consumo Real del Mes (Sin Pagos TC)
          </span>
          <span className="text-2xl font-semibold text-foreground mt-1 block font-mono">
            {formatCurrency(totalConsumption)}
          </span>
        </div>
        <div className="rounded-3xl border border-border bg-card p-5">
          <span className="block text-[10px] text-cyan-400 uppercase tracking-widest font-bold flex items-center gap-1">
            <Briefcase className="h-3 w-3" />
            Abonos / Pagos a Tarjetas (TC)
          </span>
          <span className="text-2xl font-semibold text-cyan-400 mt-1 block font-mono">
            {formatCurrency(totalTcPayments)}
          </span>
        </div>
        <div className="rounded-3xl border border-border bg-card p-5">
          <span className="block text-[10px] text-muted-foreground/80 uppercase tracking-widest font-bold flex items-center gap-1">
            <PiggyBank className="h-3 w-3" />
            Total Egresos (Consumo + Abonos TC)
          </span>
          <span className="text-2xl font-semibold text-muted-foreground mt-1 block font-mono">
            {formatCurrency(totalAllOutflows)}
          </span>
        </div>
      </div>

      {/* Expenses by category */}
      <div>
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-muted-foreground/80">
          <Shapes className="h-4 w-4" />
          Gastos por categoría
        </h3>
        <CategoryDonut
          slices={categorySlices}
          total={categoryTotal}
          formatCurrency={formatCurrency}
        />
      </div>

      {/* Day Filter Bar */}
      <DayFilterBar
        selectedDate={selectedDate}
        onChange={setSelectedDate}
        availableDates={availableDates}
        countByDate={countByDate}
        totalCount={visibleExpenses.length}
        activeMonth={activeMonth}
        accent="rose"
        inputId="expense_day_filter"
        ariaLabel="Filtrar gastos por día"
        testId="expenses-day-filter"
        summaryText={
          <>
            {filteredVisibleExpenses.length}{' '}
            {filteredVisibleExpenses.length === 1 ? 'registro' : 'registros'} ·{' '}
            <strong className="text-foreground">
              {formatCurrency(filteredTotalAmount)}
            </strong>
          </>
        }
      />

      {/* Category Filter Bar */}
      {filterTopics.length > 0 && (
        <div
          className="space-y-2.5 rounded-xl border border-border/40 bg-muted/20 p-3.5"
          data-testid="expenses-category-filter"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Filter className="h-3.5 w-3.5 text-rose-400 shrink-0" />
              <label
                htmlFor="expense_category_filter"
                className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground shrink-0"
              >
                Filtrar por categoría
              </label>
              <select
                id="expense_category_filter"
                aria-label="Filtrar gastos por categoría"
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
                className="min-w-0 flex-1 sm:flex-initial sm:min-w-[210px] px-2.5 py-1.5 rounded-lg border border-border/60 bg-card text-xs text-foreground focus:outline-none focus:border-rose-400 cursor-pointer"
              >
                <option value="ALL">
                  Todas las categorías ({dateFilteredExpenses.length})
                </option>
                {filterTopics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({countByTopic.get(t.id) ?? 0})
                  </option>
                ))}
              </select>
            </div>

            {selectedCategoryId !== 'ALL' && (
              <div className="flex items-center justify-between sm:justify-end gap-2 text-xs">
                <span className="font-mono text-muted-foreground">
                  {filteredVisibleExpenses.length}{' '}
                  {filteredVisibleExpenses.length === 1
                    ? 'registro'
                    : 'registros'}{' '}
                  ·{' '}
                  <strong className="text-foreground">
                    {formatCurrency(filteredTotalAmount)}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedCategoryId('ALL')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  <X className="h-3 w-3" />
                  Limpiar
                </button>
              </div>
            )}
          </div>

          {chipTopics.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setSelectedCategoryId('ALL')}
                aria-pressed={selectedCategoryId === 'ALL'}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
                  selectedCategoryId === 'ALL'
                    ? 'bg-rose-400 text-[#070809] border-rose-400'
                    : 'bg-card text-muted-foreground border-border/60 hover:text-foreground'
                }`}
              >
                Todas ({dateFilteredExpenses.length})
              </button>
              {chipTopics.map((t) => {
                const isSelected = selectedCategoryId === t.id;
                const count = countByTopic.get(t.id) ?? 0;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() =>
                      setSelectedCategoryId(isSelected ? 'ALL' : t.id)
                    }
                    aria-pressed={isSelected}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer border flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-rose-400 text-[#070809] border-rose-400'
                        : 'bg-card text-muted-foreground border-border/60 hover:text-foreground'
                    }`}
                  >
                    <span>{t.name}</span>
                    <span className="opacity-75 font-mono text-[10px]">
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* DESKTOP TABLE */}
      <div className="hidden lg:block overflow-x-auto border border-border/40 rounded-xl bg-card/40">
        <table className="w-full text-left text-sm border-collapse">
          <thead>
            <tr className="border-b border-border/40 bg-muted/30 text-muted-foreground/80 text-[10px] font-bold uppercase tracking-widest">
              <th className="px-1.5 py-4 xl:px-3">Tópico</th>
              <th className="px-1.5 py-4 xl:px-3">Descripción</th>
              <th className="px-1.5 py-4 xl:px-3 text-center">Pago</th>
              <th className="px-1.5 py-4 xl:px-3">Fecha</th>
              <th className="px-1.5 py-4 xl:px-3">Monto</th>
              <th className="px-1.5 py-4 xl:px-3 text-center">Origen</th>
              <th className="px-1.5 py-4 xl:px-3 text-center">Estado</th>
              <th className="px-1.5 py-4 xl:px-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border rounded-2xl border border-border bg-card">
            {filteredVisibleExpenses.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="p-8 text-center text-muted-foreground/80 italic"
                >
                  {selectedCategoryTopic || selectedDate ? (
                    <div className="flex flex-col items-center gap-2">
                      <span>
                        No hay gastos
                        {selectedCategoryTopic
                          ? ` en “${selectedCategoryTopic.name}”`
                          : ''}
                        {selectedDate
                          ? ` el ${formatShortDayLabel(selectedDate)}`
                          : ' en este periodo'}
                        .
                      </span>
                      <div className="flex items-center gap-3">
                        {selectedCategoryTopic && (
                          <button
                            type="button"
                            onClick={() => setSelectedCategoryId('ALL')}
                            className="not-italic text-xs font-semibold text-rose-400 hover:underline cursor-pointer"
                          >
                            Ver todas las categorías
                          </button>
                        )}
                        {selectedDate && (
                          <button
                            type="button"
                            onClick={() => setSelectedDate('')}
                            className="not-italic text-xs font-semibold text-rose-400 hover:underline cursor-pointer"
                          >
                            Ver todo el mes
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    'No hay gastos registrados en este periodo.'
                  )}
                </td>
              </tr>
            ) : (
              filteredVisibleExpenses.map((exp) => {
                const topic = topics.find((t) => t.id === exp.topicId);
                const isCardPurchase =
                  exp.paymentMethod === 'CREDITO' &&
                  exp.topicId !== 'topic_1787580821277';
                return (
                  <tr
                    key={exp.id}
                    className="hover:bg-muted/30 transition-all"
                    id={`expense_row_${exp.id}`}
                  >
                    <td className="px-1.5 py-4 xl:px-3">
                      <div className="flex items-center gap-2">
                        <div
                          className={`p-1.5 rounded bg-muted text-muted-foreground/80`}
                        >
                          {topic ? (
                            renderIcon(topic.icon, 'h-4 w-4')
                          ) : (
                            <ShoppingBag className="h-4 w-4" />
                          )}
                        </div>
                        <span className="font-semibold text-muted-foreground/80">
                          {topic?.name || 'Sin Tópico'}
                        </span>
                      </div>
                    </td>
                    <td className="px-1.5 py-4 xl:px-3 font-light text-muted-foreground">
                      {exp.description}
                    </td>
                    <td className="px-1.5 py-4 xl:px-3 text-center">
                      <IconChip
                        {...PAYMENT_CHIP[exp.paymentMethod ?? 'DEBITO']}
                      />
                    </td>
                    <td className="px-1.5 py-4 xl:px-3 text-muted-foreground/80 font-mono">
                      {formatDay(exp.date)}
                    </td>
                    <td className="px-1.5 py-4 xl:px-3 font-mono font-bold text-muted-foreground">
                      {formatCurrency(exp.amount)}
                    </td>
                    <td className="px-1.5 py-4 xl:px-3 text-center">
                      <IconChip
                        {...SOURCE_CHIP[
                          exp.source === 'INGRESOS' ? 'INGRESOS' : 'AHORROS'
                        ]}
                      />
                    </td>
                    <td className="px-1.5 py-4 xl:px-3">
                      <div className="flex items-center justify-center gap-1.5">
                        <IconChip
                          icon={exp.confirmed ? CheckCircle : Clock}
                          tone={exp.confirmed ? 'green' : 'neutral'}
                          label={
                            !exp.confirmed
                              ? 'Por confirmar'
                              : isCardPurchase
                                ? 'Confirmado'
                                : 'Confirmado (pagado)'
                          }
                          detail={
                            exp.confirmed
                              ? 'Ya cuenta en tus totales. Clic para dejarlo por confirmar.'
                              : 'Aún no cuenta en tus totales. Clic para confirmarlo.'
                          }
                          onClick={() => handleToggleConfirmExpense(exp.id)}
                        />
                        {isCardPurchase && exp.confirmed && (
                          <IconChip
                            icon={exp.creditPaid ? Link2 : Unlink}
                            tone={exp.creditPaid ? 'green' : 'amber'}
                            label={exp.creditPaid ? 'Cruzada TC' : 'Sin cruzar TC'}
                            detail={
                              (exp.creditPaid
                                ? 'Esta compra ya se pagó con un abono a la tarjeta.'
                                : 'Esta compra sigue pendiente de pago en la tarjeta.') +
                              (onToggleCreditPaid
                                ? exp.creditPaid
                                  ? ' Clic para marcarla sin cruzar.'
                                  : ' Clic para marcarla como cruzada.'
                                : '')
                            }
                            onClick={
                              onToggleCreditPaid
                                ? () => onToggleCreditPaid(exp.id)
                                : undefined
                            }
                          />
                        )}
                      </div>
                    </td>
                    <td className="px-1.5 py-4 xl:px-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(exp)}
                          className="p-1.5 text-muted-foreground/80 hover:text-cyan-400 hover:bg-cyan-500/10 rounded-lg transition-all cursor-pointer"
                          title="Editar gasto"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteExpense(exp.id)}
                          className="p-1.5 text-muted-foreground/80 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-all cursor-pointer"
                          title="Eliminar gasto"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* MOBILE LIST CARDS */}
      <div className="block lg:hidden space-y-2">
        {filteredVisibleExpenses.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground/80 italic border border-border/40 rounded-xl bg-card/40">
            {selectedCategoryTopic || selectedDate ? (
              <div className="flex flex-col items-center gap-2">
                <span>
                  No hay gastos
                  {selectedCategoryTopic
                    ? ` en “${selectedCategoryTopic.name}”`
                    : ''}
                  {selectedDate
                    ? ` el ${formatShortDayLabel(selectedDate)}`
                    : ' en este periodo'}
                  .
                </span>
                <div className="flex items-center gap-3">
                  {selectedCategoryTopic && (
                    <button
                      type="button"
                      onClick={() => setSelectedCategoryId('ALL')}
                      className="not-italic text-xs font-semibold text-rose-400 hover:underline cursor-pointer"
                    >
                      Ver todas las categorías
                    </button>
                  )}
                  {selectedDate && (
                    <button
                      type="button"
                      onClick={() => setSelectedDate('')}
                      className="not-italic text-xs font-semibold text-rose-400 hover:underline cursor-pointer"
                    >
                      Ver todo el mes
                    </button>
                  )}
                </div>
              </div>
            ) : (
              'No hay gastos registrados en este periodo.'
            )}
          </div>
        ) : (
          <DayGroups
            items={filteredVisibleExpenses}
            getDate={(exp) => exp.date}
            getSummary={(list) =>
              formatCurrency(
                list
                  .filter((e) => e.confirmed)
                  .reduce((sum, e) => sum + e.amount, 0)
              )
            }
            renderItem={(exp) => {
              const topic = topics.find((t) => t.id === exp.topicId);
              return (
                <button
                  onClick={() => setSelectedExpenseDetail(exp)}
                  className="w-full rounded-2xl px-1 py-3 text-left hover:bg-muted/30 transition-all active:scale-[0.98]"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-expense-muted text-expense">
                      {topic ? (
                        renderIcon(topic.icon, 'h-5 w-5')
                      ) : (
                        <ShoppingBag className="h-5 w-5" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-foreground truncate">
                        {exp.description}
                      </div>
                      <div className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                        <span className="truncate">
                          {topic?.name || 'Sin Tópico'}
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0 flex items-center gap-3">
                      <div className="flex flex-col items-end gap-1.5">
                        <div className="font-mono font-bold text-foreground">
                          {formatCurrency(exp.amount)}
                        </div>
                        {renderReconciliationBadge(
                          exp.reconciliationStatus,
                          exp.verificationSource
                        )}
                        {exp.paymentMethod === 'CREDITO' &&
                          exp.confirmed &&
                          exp.topicId !== 'topic_1787580821277' && (
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase whitespace-nowrap ${
                                exp.creditPaid
                                  ? 'bg-emerald-500/10 text-emerald-400'
                                  : 'bg-amber-500/10 text-amber-400'
                              }`}
                            >
                              {exp.creditPaid ? 'Cruzada TC' : 'Sin cruzar TC'}
                            </span>
                          )}
                      </div>
                      <span
                        className={`h-2 w-2 rounded-full ${exp.confirmed ? 'bg-rose-400' : 'bg-muted-foreground/40'}`}
                      />
                    </div>
                  </div>
                </button>
              );
            }}
          />
        )}
      </div>

      {/* MOBILE DETAIL MODAL */}
      {selectedExpenseDetail && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-end sm:items-center justify-center p-4 z-50 lg:hidden animate-in fade-in">
          <div className="bg-popover rounded-3xl sm:rounded-2xl w-full max-w-md border border-border/40 overflow-hidden shadow-2xl animate-in slide-in-from-bottom-8 sm:slide-in-from-bottom-0 sm:zoom-in-95">
            <div className="p-6">
              <div className="flex justify-between items-start mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-2xl bg-rose-500/10 text-rose-400">
                    {topics.find(
                      (t) => t.id === selectedExpenseDetail.topicId
                    ) ? (
                      renderIcon(
                        topics.find(
                          (t) => t.id === selectedExpenseDetail.topicId
                        )!.icon,
                        'h-6 w-6'
                      )
                    ) : (
                      <ShoppingBag className="h-6 w-6" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-foreground leading-tight">
                      {selectedExpenseDetail.description}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {topics.find(
                        (t) => t.id === selectedExpenseDetail.topicId
                      )?.name || 'Sin Tópico'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedExpenseDetail(null)}
                  className="p-2 text-muted-foreground/80 hover:bg-muted rounded-full transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center py-3 border-b border-border/40">
                  <span className="text-sm text-muted-foreground">Monto</span>
                  <span className="font-mono font-bold text-lg text-foreground">
                    {formatCurrency(selectedExpenseDetail.amount)}
                  </span>
                </div>

                <div className="flex justify-between items-center py-3 border-b border-border/40">
                  <span className="text-sm text-muted-foreground">Fecha</span>
                  <span className="font-mono text-sm text-foreground">
                    {selectedExpenseDetail.date}
                  </span>
                </div>

                <div className="flex justify-between items-center py-3 border-b border-border/40">
                  <span className="text-sm text-muted-foreground">
                    Método de Pago
                  </span>
                  <span className="text-sm font-medium text-foreground">
                    {selectedExpenseDetail.paymentMethod === 'EFECTIVO'
                      ? '💰 Efectivo'
                      : selectedExpenseDetail.paymentMethod === 'CREDITO'
                        ? '💳 Crédito'
                        : '🪪 Débito'}
                  </span>
                </div>

                <div className="flex justify-between items-center py-3 border-b border-border/40">
                  <span className="text-sm text-muted-foreground">Origen</span>
                  <span
                    className={`text-[10px] px-2 py-1 rounded font-bold uppercase tracking-wider ${selectedExpenseDetail.source === 'INGRESOS' ? 'bg-cyan-500/10 text-cyan-400' : 'bg-pink-500/10 text-pink-400'}`}
                  >
                    {selectedExpenseDetail.source === 'INGRESOS'
                      ? 'Ingresos'
                      : 'Ahorros'}
                  </span>
                </div>

                {(selectedExpenseDetail.reconciliationStatus ||
                  selectedExpenseDetail.verificationSource) && (
                  <div className="flex justify-between items-center py-3 border-b border-border/40">
                    <span className="text-sm text-muted-foreground">
                      Estado
                    </span>
                    {renderReconciliationBadge(
                      selectedExpenseDetail.reconciliationStatus,
                      selectedExpenseDetail.verificationSource
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 mt-8">
                <button
                  onClick={() => {
                    handleToggleConfirmExpense(selectedExpenseDetail.id);
                    setSelectedExpenseDetail({
                      ...selectedExpenseDetail,
                      confirmed: !selectedExpenseDetail.confirmed,
                    });
                  }}
                  className={`col-span-2 p-3 rounded-xl flex items-center justify-center gap-2 font-semibold text-sm transition-colors ${
                    selectedExpenseDetail.confirmed
                      ? 'bg-rose-500/10 text-rose-400 hover:bg-rose-500/20'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  }`}
                >
                  {selectedExpenseDetail.confirmed ? (
                    <CheckCircle className="h-4 w-4" />
                  ) : (
                    <Clock className="h-4 w-4" />
                  )}
                  {selectedExpenseDetail.confirmed
                    ? 'Marcado como Pagado'
                    : 'Marcar como Pagado'}
                </button>
                {selectedExpenseDetail.paymentMethod === 'CREDITO' &&
                  selectedExpenseDetail.confirmed &&
                  selectedExpenseDetail.topicId !== 'topic_1787580821277' &&
                  onToggleCreditPaid && (
                    <button
                      type="button"
                      onClick={() => {
                        onToggleCreditPaid(selectedExpenseDetail.id);
                        setSelectedExpenseDetail({
                          ...selectedExpenseDetail,
                          creditPaid: !selectedExpenseDetail.creditPaid,
                        });
                      }}
                      className={`col-span-2 p-3 rounded-xl flex items-center justify-center gap-2 font-semibold text-sm transition-colors cursor-pointer ${
                        selectedExpenseDetail.creditPaid
                          ? 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                          : 'bg-amber-500/10 text-amber-400 hover:bg-amber-500/20'
                      }`}
                    >
                      {selectedExpenseDetail.creditPaid ? (
                        <>
                          <CheckCircle className="h-4 w-4" />
                          Cruzada con pago TC (tocar para revertir)
                        </>
                      ) : (
                        <>
                          <Clock className="h-4 w-4" />
                          Marcar como cruzada en TC
                        </>
                      )}
                    </button>
                  )}
                <button
                  onClick={() => {
                    setSelectedExpenseDetail(null);
                    handleOpenEdit(selectedExpenseDetail);
                  }}
                  className="p-3 rounded-xl flex items-center justify-center gap-2 font-semibold text-sm bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500/20 transition-colors"
                >
                  <Pencil className="h-4 w-4" />
                  Editar
                </button>
                <button
                  onClick={() => {
                    setSelectedExpenseDetail(null);
                    handleDeleteExpense(selectedExpenseDetail.id);
                  }}
                  className="p-3 rounded-xl flex items-center justify-center gap-2 font-semibold text-sm bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                  Eliminar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <MovementForm
          title={editingExpense ? 'Editar Gasto' : 'Registrar Gasto'}
          submitLabel={editingExpense ? 'Guardar Cambios' : 'Registrar Gasto'}
          topics={topics}
          initial={{
            type: 'EXPENSE',
            description: editingExpense?.description ?? '',
            amount: editingExpense?.amount ?? 0,
            topicId: editingExpense?.topicId ?? expenseTopics[0].id,
            date: editingExpense?.date ?? localToday(),
            method: editingExpense?.paymentMethod ?? 'DEBITO',
            source: editingExpense?.source ?? 'INGRESOS',
            confirmed: editingExpense?.confirmed ?? true,
          }}
          onSubmit={handleSubmit}
          onClose={() => setIsModalOpen(false)}
        />
      )}
    </div>
  );
}
