import { describe, expect, it } from 'vitest';
import {
  Expense,
  SavingContribution,
  SavingGoal,
  SavingsMovement,
  SavingsPocket,
} from '../types';
import {
  DEFAULT_POCKET_ID,
  goalSavedAmount,
  overdrawsPocket,
  parseMoney,
  reconcileAmount,
  summarizeSavings,
} from './savingsPockets';

const goal: SavingGoal = {
  id: 'g1',
  name: 'Emergencias',
  targetAmount: 1000,
  currentAmount: 500,
  deadline: '2030-12-31',
  topicId: 't1',
};
const deposit = (
  amount: number,
  extra: Partial<SavingContribution> = {}
): SavingContribution => ({
  id: `c${amount}`,
  goalId: 'g1',
  amount,
  date: '2030-01-10',
  description: 'Aporte',
  ...extra,
});
const cdt: SavingsPocket = {
  id: 'p_cdt',
  name: 'CDT',
  kind: 'CDT',
  goalId: 'g1',
  maturityDate: '2030-12-15',
};
const move = (extra: Partial<SavingsMovement>): SavingsMovement => ({
  id: 'm1',
  type: 'TRANSFER',
  amount: 0,
  date: '2030-02-01',
  reason: 'x',
  ...extra,
});
const base = {
  pockets: [] as SavingsPocket[],
  movements: [] as SavingsMovement[],
  contributions: [] as SavingContribution[],
  expenses: [] as Expense[],
  goals: [goal],
  startingSavings: 0,
};

describe('summarizeSavings', () => {
  it('puts existing deposits and savings-funded expenses in "Fondo"', () => {
    const s = summarizeSavings({
      ...base,
      startingSavings: 100,
      contributions: [deposit(500)],
      expenses: [
        {
          id: 'e1',
          description: 'Viaje',
          amount: 200,
          topicId: 't9',
          date: '2030-02-02',
          source: 'AHORROS',
          confirmed: true,
        },
      ],
    });
    expect(s.pockets).toHaveLength(1);
    expect(s.pockets[0]).toMatchObject({
      id: DEFAULT_POCKET_ID,
      name: 'Fondo',
      balance: 400,
    });
    expect(s.total).toBe(400);
  });

  it('moves money between pockets without changing the total', () => {
    const s = summarizeSavings({
      ...base,
      pockets: [cdt],
      contributions: [deposit(500)],
      movements: [
        move({
          amount: 300,
          fromPocketId: DEFAULT_POCKET_ID,
          toPocketId: 'p_cdt',
        }),
      ],
    });
    expect(s.total).toBe(500);
    expect(s.available).toBe(200);
    expect(s.locked).toBe(300);
  });

  it('lowers the total on a withdrawal', () => {
    const s = summarizeSavings({
      ...base,
      contributions: [deposit(500)],
      movements: [
        move({ type: 'WITHDRAWAL', amount: 120, fromPocketId: DEFAULT_POCKET_ID }),
      ],
    });
    expect(s.total).toBe(380);
  });

  it('applies a signed adjustment to the pocket', () => {
    const s = summarizeSavings({
      ...base,
      contributions: [deposit(500)],
      movements: [
        move({ type: 'ADJUSTMENT', amount: -50, toPocketId: DEFAULT_POCKET_ID }),
      ],
    });
    expect(s.total).toBe(450);
  });

  it('sends a deposit to the pocket it names', () => {
    const s = summarizeSavings({
      ...base,
      pockets: [cdt],
      contributions: [deposit(500, { pocketId: 'p_cdt' })],
    });
    expect(s.locked).toBe(500);
    expect(s.available).toBe(0);
  });

  it('keeps money visible when a movement names a pocket that no longer exists', () => {
    const s = summarizeSavings({
      ...base,
      contributions: [deposit(500, { pocketId: 'gone' })],
    });
    expect(s.total).toBe(500);
    expect(s.pockets[0].balance).toBe(500);
  });

  it('lists a CDT that matures within 30 days, not later ones', () => {
    const input = {
      ...base,
      pockets: [cdt],
      contributions: [deposit(500, { pocketId: 'p_cdt' })],
    };
    expect(
      summarizeSavings({ ...input, today: '2030-11-15' }).maturingSoon
    ).toEqual([expect.objectContaining({ id: 'p_cdt', daysToMaturity: 30 })]);
    expect(
      summarizeSavings({ ...input, today: '2030-11-14' }).maturingSoon
    ).toEqual([]);
  });
});

describe('goalSavedAmount', () => {
  it('follows the balance of the pockets linked to the goal', () => {
    const s = summarizeSavings({
      ...base,
      pockets: [cdt],
      contributions: [deposit(500)],
      movements: [
        move({ amount: 300, fromPocketId: DEFAULT_POCKET_ID, toPocketId: 'p_cdt' }),
        move({
          id: 'm2',
          type: 'WITHDRAWAL',
          amount: 200,
          fromPocketId: DEFAULT_POCKET_ID,
        }),
      ],
    });
    expect(goalSavedAmount(goal, s)).toBe(300);
  });

  it('keeps the recorded amount when "Fondo" holds deposits of several goals', () => {
    const other = { ...goal, id: 'g2', currentAmount: 70 };
    const s = summarizeSavings({
      ...base,
      goals: [goal, other],
      contributions: [deposit(500), deposit(70, { goalId: 'g2' })],
    });
    expect(goalSavedAmount(goal, s)).toBe(500);
    expect(goalSavedAmount(other, s)).toBe(70);
  });
});

describe('goalSavedAmount with a dedicated pocket', () => {
  it('drops after a withdrawal when "Fondo" holds no deposits', () => {
    const s = summarizeSavings({
      ...base,
      pockets: [cdt],
      contributions: [deposit(500, { pocketId: 'p_cdt' })],
      movements: [
        move({ type: 'WITHDRAWAL', amount: 200, fromPocketId: 'p_cdt' }),
      ],
    });
    expect(goalSavedAmount(goal, s)).toBe(300);
  });

  it('ignores a "Fondo" mix that has none of its deposits', () => {
    const others = ['g2', 'g3'].map((id) => ({ ...goal, id }));
    const s = summarizeSavings({
      ...base,
      goals: [goal, ...others],
      pockets: [cdt],
      contributions: [
        deposit(500, { pocketId: 'p_cdt' }),
        deposit(10, { goalId: 'g2' }),
        deposit(20, { goalId: 'g3' }),
      ],
      movements: [
        move({ type: 'WITHDRAWAL', amount: 200, fromPocketId: 'p_cdt' }),
      ],
    });
    expect(goalSavedAmount(goal, s)).toBe(300);
  });
});

describe('overdrawsPocket', () => {
  const input = {
    ...base,
    pockets: [cdt],
    contributions: [deposit(500)],
    movements: [
      move({ amount: 300, fromPocketId: DEFAULT_POCKET_ID, toPocketId: 'p_cdt' }),
    ],
  };

  it('detects a change that leaves a pocket below zero', () => {
    expect(overdrawsPocket(input, { contributions: [] })).toBe(true);
    expect(overdrawsPocket(input, { contributions: [deposit(300)] })).toBe(
      false
    );
    expect(overdrawsPocket(input, { movements: [] })).toBe(false);
  });

  it('does not restrict savings without pocket movements', () => {
    const plain = { ...input, movements: [] };
    expect(overdrawsPocket(plain, { contributions: [] })).toBe(false);
  });
});

describe('parseMoney', () => {
  it('reads the usual ways of writing pesos', () => {
    expect(
      ['0', '51.000', '$2.000.000', 'COP 900000', '2,000,000', '1.500,50'].map(
        parseMoney
      )
    ).toEqual([0, 51000, 2000000, 900000, 2000000, 1500.5]);
  });

  it('returns null instead of zero for anything else', () => {
    expect(['', 'abc', '-', '-500', '12x', '1.50.0'].map(parseMoney)).toEqual(
      Array(6).fill(null)
    );
  });
});

describe('reconcileAmount', () => {
  it('returns the signed difference with the real balance', () => {
    expect(reconcileAmount(900, 0)).toBe(-900);
    expect(reconcileAmount(900, 1000)).toBe(100);
  });
});
