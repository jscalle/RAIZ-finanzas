import { describe, it, expect } from 'vitest';
import {
  parseBankNotificationFallback,
  parseColombianCurrencyAmount,
} from './notificationAutomation';

describe('parseColombianCurrencyAmount', () => {
  it('parses comma-thousands US/Bancolombia transfer formats accurately without truncating', () => {
    expect(parseColombianCurrencyAmount('139,000')).toBe(139000);
    expect(parseColombianCurrencyAmount('190,868.00')).toBe(190868);
    expect(parseColombianCurrencyAmount('250,000.00')).toBe(250000);
    expect(parseColombianCurrencyAmount('400,654.69')).toBe(400654.69);
    expect(parseColombianCurrencyAmount('1,250,000.00')).toBe(1250000);
  });

  it('parses dot-thousands Colombian formats accurately', () => {
    expect(parseColombianCurrencyAmount('62.900')).toBe(62900);
    expect(parseColombianCurrencyAmount('139.000')).toBe(139000);
    expect(parseColombianCurrencyAmount('64.800,00')).toBe(64800);
    expect(parseColombianCurrencyAmount('1.189.258,00')).toBe(1189258);
    expect(parseColombianCurrencyAmount('1.250.000,50')).toBe(1250000.5);
  });

  it('handles plain numbers and short cents decimals correctly', () => {
    expect(parseColombianCurrencyAmount('50000')).toBe(50000);
    expect(parseColombianCurrencyAmount('2378')).toBe(2378);
    expect(parseColombianCurrencyAmount('48,50')).toBe(48.5);
    expect(parseColombianCurrencyAmount('48.50')).toBe(48.5);
  });
});

describe('parseBankNotificationFallback', () => {
  it('parses Bancolombia debit transfer with $139,000 as 139000', () => {
    const parsed = parseBankNotificationFallback(
      'Bancolombia: Transferiste $139,000 desde tu cuenta *1924 a la cuenta *27700000001 el 15/11/2026 a las 16:06. ¿Dudas? Llamanos al 018000931987.'
    );
    expect(parsed).toMatchObject({
      type: 'EXPENSE',
      amount: 139000,
      paymentMethod: 'DEBITO',
      date: '2026-11-15',
      cardLast4: '1924',
    });
  });

  it('parses Bancolombia PSE/bill payment $190,868.00 and $400,654.69 in full COP', () => {
    const epm = parseBankNotificationFallback(
      'Bancolombia: Pagaste $190,868.00 a Epm servicios p desde tu producto *1924 el 13/11/2026 16:16. Estamos cerca'
    );
    expect(epm).toMatchObject({
      type: 'EXPENSE',
      amount: 190868,
      paymentMethod: 'DEBITO',
      date: '2026-11-13',
    });

    const addi = parseBankNotificationFallback(
      'Bancolombia: Pagaste $400,654.69 a P A ADDI desde tu producto 0119 el 13/11/2026 08:09:28. Estamos cerca'
    );
    expect(addi).toMatchObject({
      type: 'EXPENSE',
      amount: 400654.69,
      paymentMethod: 'DEBITO',
      date: '2026-11-13',
    });
  });

  it('parses Bre-b transfers ($250,000.00) with 2-digit year dates for both expense and income', () => {
    const sent = parseBankNotificationFallback(
      'Bancolombia: USER, transferiste $250,000.00 a la llave @demo123 desde tu cuenta *1924 a PERSONA DEMO el 08/11/26 a las 20:56.'
    );
    expect(sent).toMatchObject({
      type: 'EXPENSE',
      amount: 250000,
      paymentMethod: 'DEBITO',
      date: '2026-11-08',
    });

    const received = parseBankNotificationFallback(
      'Bancolombia: USER, recibiste una transferencia de PERSONA DEMO por $250,000.00 en tu cuenta *1924 conectada a la llave 1150000000 el 13/11/26 a las 15:02.'
    );
    expect(received).toMatchObject({
      type: 'INCOME',
      amount: 250000,
      paymentMethod: 'DEBITO',
      date: '2026-11-13',
    });
  });

  it('extracts ATM merchant name instead of "las" from withdrawal SMS', () => {
    const atm = parseBankNotificationFallback(
      'Bancolombia: Retiraste $100.000,00 en AERO_JMC2 de tu T.Deb **2751 el 12/11/2026 a las 17:55. Estamos cerca'
    );
    expect(atm).toMatchObject({
      type: 'EXPENSE',
      amount: 100000,
      paymentMethod: 'DEBITO',
      merchant: 'AERO_JMC2',
      date: '2026-11-12',
    });
  });

  it('ignores non-transactional promotional SMS containing calendar years like 2026', () => {
    const promo = parseBankNotificationFallback(
      'Bancolombia: Juan, revisa tus 12 actividades sugeridas antes de terminar 2026. Agregalas en Tu calendario'
    );
    expect(promo).toBeNull();
  });
});
