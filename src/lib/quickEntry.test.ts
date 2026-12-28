import { describe, expect, it } from 'vitest';
import { formatAmount, readEntry } from './quickEntry';

describe('readEntry', () => {
  it('finds the amount whichever field it was typed in', () => {
    const expected = { description: 'Almuerzo', amount: 25000 };
    expect(readEntry('Almuerzo', '25.000')).toMatchObject({
      ...expected,
      amountField: 1,
    });
    expect(readEntry('$25000', ' Almuerzo ')).toMatchObject({
      ...expected,
      amountField: 0,
    });
  });

  it('knows the amount before the other field is filled', () => {
    expect(readEntry('25000', '')).toEqual({
      description: '',
      amount: 25000,
      amountField: 0,
    });
  });

  it('keeps numbers inside a description as text', () => {
    expect(readEntry('Gasolina 95', '60.000')).toMatchObject({
      description: 'Gasolina 95',
      amount: 60000,
    });
  });

  it('goes by position when both fields are numbers', () => {
    expect(readEntry('1994', '45.000')).toMatchObject({
      description: '1994',
      amount: 45000,
    });
  });

  it('has no amount when neither field is a number', () => {
    expect(readEntry('Almuerzo', 'con Ana').amount).toBeNull();
  });
});

describe('formatAmount', () => {
  it('writes amounts so they are read back unchanged', () => {
    for (const n of [900, 25000, 1234567, 45072.5]) {
      expect(readEntry('x', formatAmount(n)).amount).toBe(n);
    }
  });
});
