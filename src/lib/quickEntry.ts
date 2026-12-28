import { parseMoney } from './savingsPockets';

export interface QuickEntry {
  description: string;
  /** null while no field holds a clear amount. */
  amount: number | null;
  /** Which of the two fields holds the amount. */
  amountField: 0 | 1;
}

/**
 * Reads the two free fields of the quick form in any order: the one that is only a
 * number is the amount, the other the description. Two numbers go by position.
 */
export function readEntry(first: string, second: string): QuickEntry {
  const secondAmount = parseMoney(second);
  const firstAmount = secondAmount === null ? parseMoney(first) : null;
  return firstAmount !== null
    ? { description: second.trim(), amount: firstAmount, amountField: 0 }
    : { description: first.trim(), amount: secondAmount, amountField: 1 };
}

export function formatAmount(amount: number): string {
  return amount.toLocaleString('es-CO', { maximumFractionDigits: 2 });
}
