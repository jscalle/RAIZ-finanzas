import {
  Expense,
  SavingContribution,
  SavingGoal,
  SavingsMovement,
  SavingsPocket,
} from '../types';

// Holds every deposit and savings-funded expense that names no pocket, including
// all records created before pockets existed.
export const DEFAULT_POCKET_ID = 'pocket_fondo';
export const MATURITY_NOTICE_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface PocketBalance extends SavingsPocket {
  balance: number;
  daysToMaturity?: number;
}

export interface SavingsSummary {
  pockets: PocketBalance[];
  total: number;
  available: number;
  locked: number;
  maturingSoon: PocketBalance[];
  /** Goals whose deposits share the default pocket with other goals. */
  mixedGoalIds: string[];
}

export interface SavingsInput {
  pockets: SavingsPocket[];
  movements: SavingsMovement[];
  contributions: SavingContribution[];
  expenses: Expense[];
  goals: SavingGoal[];
  startingSavings: number;
  today?: string;
}

/** Expenses paid with savings, without the mirror records that deposits create. */
export function isSavingsFundedExpense(e: Expense): boolean {
  return (
    e.confirmed &&
    e.source === 'AHORROS' &&
    e.topicId !== 'topic_ahorros' &&
    !String(e.id || '').startsWith('exp_from_contrib_')
  );
}

export function localToday(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function daysUntil(date: string, today: string): number {
  return Math.round(
    (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) /
      DAY_MS
  );
}

export function summarizeSavings({
  pockets,
  movements,
  contributions,
  expenses,
  goals,
  startingSavings,
  today = localToday(),
}: SavingsInput): SavingsSummary {
  const stored = pockets.find((p) => p.id === DEFAULT_POCKET_ID);
  const all: SavingsPocket[] = [
    stored ?? { id: DEFAULT_POCKET_ID, name: 'Fondo', kind: 'LIQUID' },
    ...pockets.filter((p) => p.id !== DEFAULT_POCKET_ID),
  ];

  // Money whose pocket is unknown stays visible in the default pocket.
  const known = new Set(all.map((p) => p.id));
  const resolve = (id?: string) =>
    id && known.has(id) ? id : DEFAULT_POCKET_ID;
  const balances = new Map(all.map((p) => [p.id, 0]));
  const add = (id: string | undefined, amount: number) => {
    const key = resolve(id);
    balances.set(key, (balances.get(key) ?? 0) + amount);
  };

  add(DEFAULT_POCKET_ID, startingSavings);
  contributions.forEach((c) => add(c.pocketId, c.amount));
  expenses
    .filter(isSavingsFundedExpense)
    .forEach((e) => add(DEFAULT_POCKET_ID, -e.amount));
  movements.forEach((m) => {
    if (m.type !== 'ADJUSTMENT') add(m.fromPocketId, -m.amount);
    if (m.type !== 'WITHDRAWAL') add(m.toPocketId, m.amount);
  });

  // While every deposit in the default pocket serves one goal, the pocket belongs to it.
  const goalIds = new Set(goals.map((g) => g.id));
  const defaultGoals = new Set(
    contributions
      .filter((c) => resolve(c.pocketId) === DEFAULT_POCKET_ID)
      .map((c) => c.goalId)
  );
  const [onlyGoal] = defaultGoals;
  const impliedGoal =
    defaultGoals.size === 1 && goalIds.has(onlyGoal) ? onlyGoal : undefined;

  const withBalance = all.map((p): PocketBalance => {
    const linked =
      p.goalId ?? (p.id === DEFAULT_POCKET_ID ? impliedGoal : undefined);
    return {
      ...p,
      goalId: linked && goalIds.has(linked) ? linked : undefined,
      balance: balances.get(p.id) ?? 0,
      ...(p.kind === 'CDT' && p.maturityDate
        ? { daysToMaturity: daysUntil(p.maturityDate, today) }
        : {}),
    };
  });
  const sum = (rows: PocketBalance[]) =>
    rows.reduce((acc, p) => acc + p.balance, 0);

  const defaultPocketGoal = withBalance[0].goalId;

  return {
    pockets: withBalance,
    mixedGoalIds: defaultPocketGoal ? [] : [...defaultGoals],
    total: sum(withBalance),
    available: sum(withBalance.filter((p) => p.kind === 'LIQUID')),
    locked: sum(withBalance.filter((p) => p.kind === 'CDT')),
    maturingSoon: withBalance.filter(
      (p) =>
        p.balance > 0 &&
        p.daysToMaturity !== undefined &&
        p.daysToMaturity <= MATURITY_NOTICE_DAYS
    ),
  };
}

/**
 * What a goal has saved: the balance of its pockets. When the default pocket mixes
 * deposits of several goals there is no way to split it, so the recorded amount stands.
 */
export function goalSavedAmount(
  goal: SavingGoal,
  summary: SavingsSummary
): number {
  const linked = summary.pockets.filter((p) => p.goalId === goal.id);
  if (linked.length === 0 || summary.mixedGoalIds.includes(goal.id)) {
    return goal.currentAmount;
  }
  return Math.max(
    0,
    linked.reduce((acc, p) => acc + p.balance, 0)
  );
}

/**
 * Whether changing the stored records would leave a pocket below zero, or further below.
 * Savings without pocket movements keep working as they did before pockets.
 */
export function overdrawsPocket(
  input: SavingsInput,
  change: Partial<SavingsInput>
): boolean {
  if (input.movements.length === 0) return false;
  const before = new Map(
    summarizeSavings(input).pockets.map((p) => [p.id, p.balance])
  );
  return summarizeSavings({ ...input, ...change }).pockets.some(
    (p) => p.balance < 0 && p.balance < (before.get(p.id) ?? 0)
  );
}

/** Reads a typed amount in pesos; null when it is not a clear, positive amount. */
export function parseMoney(text: string): number | null {
  const t = text.replace(/cop|[$\s]/gi, '');
  if (/^\d{1,3}(,\d{3})+$/.test(t)) return Number(t.replace(/,/g, ''));
  if (/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(t)) {
    return Number(t.replace(/\./g, '').replace(',', '.'));
  }
  return null;
}

/** Signed adjustment that takes a pocket from its app balance to the real one. */
export function reconcileAmount(balance: number, realBalance: number): number {
  return realBalance - balance;
}
