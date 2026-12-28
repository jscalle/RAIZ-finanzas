import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import DashboardSection from './DashboardSection';
import { summarizeSavings } from '../lib/savingsPockets';
import { Expense, SavingGoal, SavingsPocket, Topic } from '../types';

const INFO_AVAILABLE = 'Más información sobre el disponible real para gastar';

// A deterministic currency formatter so assertions can match exact text.
const formatCurrency = (amount: number) => `$${amount.toLocaleString('en-US')}`;

const topics: Topic[] = [
  {
    id: 'food',
    name: 'Comida',
    type: 'EXPENSE',
    icon: 'Utensils',
    color: 'amber',
    monthlyLimit: 100,
  },
  {
    id: 'rent',
    name: 'Arriendo',
    type: 'EXPENSE',
    icon: 'Home',
    color: 'cyan',
  },
  {
    id: 'salary',
    name: 'Salario',
    type: 'INCOME',
    icon: 'Wallet',
    color: 'emerald',
  },
];

const summarize = (
  over: Partial<Parameters<typeof summarizeSavings>[0]> = {}
) =>
  summarizeSavings({
    pockets: [],
    movements: [],
    contributions: [],
    expenses: [],
    goals: [],
    startingSavings: 0,
    today: '2030-11-20',
    ...over,
  });

function buildProps(
  overrides: Partial<React.ComponentProps<typeof DashboardSection>> = {}
) {
  const base: React.ComponentProps<typeof DashboardSection> = {
    expenses: [],
    goals: [] as SavingGoal[],
    topics,
    savings: summarize(),
    formatCurrency,
    privacyMode: 'real',
    setPrivacyMode: vi.fn(),
    privacyScale: 1,
    setPrivacyScale: vi.fn(),
    activeMonth: '2024-01',
    setActiveMonth: vi.fn(),
    capitalDisponible: 5000,
    cashPool: 1000,
    totals: { ingreso: 4000, gasto: 1000, ahorro: 500 },
    recentTransactions: [],
  };
  return { ...base, ...overrides };
}

describe('DashboardSection', () => {
  it('should render the separated real liquid available balance independently of planned category limits', () => {
    // Liquid headline = ingreso (4000) - ahorro (500) - debit/cash (0) - TC payments (0) = 3500.
    // Planned category limit (100) stays inside Topes del mes, not deducted from real cash.
    render(
      <DashboardSection
        {...buildProps({ totals: { ingreso: 4000, gasto: 1000, ahorro: 500 } })}
      />
    );
    expect(screen.getByText('Disponible real para gastar')).toBeInTheDocument();
    expect(screen.getByText('$3,500')).toBeInTheDocument();
  });

  describe('balance carried over from earlier months, payment methods, and calibration', () => {
    const exp = (over: Partial<Expense>): Expense =>
      ({
        id: 'e1',
        description: 'x',
        amount: 300,
        topicId: 'rent',
        date: '2024-01-10',
        source: 'INGRESOS',
        confirmed: true,
        paymentMethod: 'DEBITO',
        ...over,
      }) as Expense;
    const totals = { ingreso: 4000, gasto: 1000, ahorro: 500 };

    it('adds the balance from the previous month to the headline and says so in a small subtitle', () => {
      render(<DashboardSection {...buildProps({ totals, carryOver: 1500 })} />);
      // 1500 + 4000 - 500 = 5000
      expect(screen.getByText('$5,000')).toBeInTheDocument();
      expect(
        screen.getByText('Incluye $1,500 del mes anterior')
      ).toBeInTheDocument();
      // The formula is one tap away, not on the screen all the time.
      expect(screen.queryByText(/Saldo del mes anterior/)).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: INFO_AVAILABLE }));
      expect(
        screen.getByText(/Saldo del mes anterior \(\$1,500\)/)
      ).toBeInTheDocument();
    });

    it('preserves carryOver even when current month income is zero', () => {
      render(
        <DashboardSection
          {...buildProps({
            totals: { ingreso: 0, gasto: 0, ahorro: 0 },
            carryOver: 302000,
          })}
        />
      );
      expect(screen.getByText('$302,000')).toBeInTheDocument();
    });

    it('subtracts DEBITO spending and TC payments, but not CREDITO purchases or savings-funded spending', () => {
      const expenses = [
        exp({ id: 'a', topicId: 'rent', amount: 200, paymentMethod: 'DEBITO' }),
        exp({ id: 'b', topicId: 'food', amount: 700, paymentMethod: 'CREDITO' }),
        exp({ id: 'c', topicId: 'topic_1787580821277', amount: 300, paymentMethod: 'DEBITO' }),
        exp({ id: 'd', topicId: 'rent', amount: 999, source: 'AHORROS', paymentMethod: 'EFECTIVO' }),
      ];
      // 4000 - 500 (ahorro) - 200 (debit) - 300 (TC payment) = 3000;
      // CREDITO (700) and AHORROS (999) do not reduce liquid balance.
      render(
        <DashboardSection
          {...buildProps({
            totals,
            expenses,
          })}
        />
      );
      expect(screen.getByText('$3,000')).toBeInTheDocument();
    });

    it('displays provided liquidBalance and anchor date when calibrated', () => {
      render(
        <DashboardSection
          {...buildProps({
            activeMonth: '2026-11',
            liquidBalance: 302000,
            cashPool: 0,
            balanceAnchor: { amount: 302000, effectiveDate: '2026-11-14' },
            totals: { ingreso: 0, gasto: 2483001, ahorro: 0 },
          })}
        />
      );
      expect(screen.getByText('$302,000')).toBeInTheDocument();
      expect(
        screen.getByText(/Calibrado al 2026-11-14/)
      ).toBeInTheDocument();
    });

    it('never goes below zero', () => {
      render(
        <DashboardSection
          {...buildProps({
            totals: { ingreso: 0, gasto: 0, ahorro: 0 },
            expenses: [exp({ amount: 5000 })],
          })}
        />
      );
      expect(screen.getAllByText('$0').length).toBeGreaterThan(0);
    });
  });

  describe('explanations behind the (i) buttons', () => {
    it('keeps the long descriptions off the screen until someone taps (i)', () => {
      render(<DashboardSection {...buildProps()} />);
      for (const text of [
        /Cálculo:/,
        /Suma de las compras registradas/,
        /Calibración de Topes/,
        /Promedio Mensual Real/,
      ]) {
        expect(screen.queryByText(text)).toBeNull();
      }
    });

    it('explains the available figure and its calculation', () => {
      render(<DashboardSection {...buildProps()} />);
      fireEvent.click(screen.getByRole('button', { name: INFO_AVAILABLE }));
      const dialog = screen.getByRole('dialog', {
        name: 'Disponible real para gastar',
      });
      expect(
        within(dialog).getByText(/Cálculo: Ingresos \(\$4,000\)/)
      ).toBeInTheDocument();
      expect(
        within(dialog).getByText(/dinero líquido real que tienes disponible/i)
      ).toBeInTheDocument();
    });

    it('explains the unpaid card purchases and how the limits per category work', () => {
      render(<DashboardSection {...buildProps()} />);
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Más información sobre las compras con TC sin cruzar',
        })
      );
      expect(
        screen.getByText(/Suma de las compras registradas/)
      ).toBeInTheDocument();
      fireEvent.keyDown(window, { key: 'Escape' });
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Más información sobre el presupuesto por categoría',
        })
      );
      expect(screen.getByText(/Promedio Mensual Real/)).toBeInTheDocument();
    });

    it('shows how it was paid this month as three plain rows with their amounts', () => {
      const expenses = [
        {
          id: 'a',
          description: 'x',
          amount: 100,
          topicId: 'rent',
          date: '2024-01-10',
          source: 'INGRESOS',
          confirmed: true,
          paymentMethod: 'DEBITO',
        },
        {
          id: 'b',
          description: 'y',
          amount: 70,
          topicId: 'rent',
          date: '2024-01-11',
          source: 'INGRESOS',
          confirmed: true,
          paymentMethod: 'CREDITO',
        },
      ] as Expense[];
      render(<DashboardSection {...buildProps({ expenses })} />);
      const card = screen.getByText('Cómo pagaste este mes').parentElement!;
      expect(within(card).getByText('Débito / Efectivo')).toBeInTheDocument();
      expect(within(card).getByText('$100')).toBeInTheDocument();
      expect(
        within(card).getByText('Compras con tarjeta de crédito')
      ).toBeInTheDocument();
      expect(within(card).getByText('$70')).toBeInTheDocument();
      expect(within(card).getByText('Pagos a tarjetas')).toBeInTheDocument();
    });
  });

  it('keeps phone layouts from overflowing the screen with long descriptions', () => {
    // jsdom has no layout engine, so pin the classes that prevent the overflow:
    // an unnamed grid column grows to its widest unbreakable text (e.g. a long
    // description), pushing cards past the right edge on phones.
    const { container } = render(
      <DashboardSection
        {...buildProps({ totals: { ingreso: 4000, gasto: 1000, ahorro: 500 } })}
      />
    );
    const responsiveGrids = Array.from(
      container.querySelectorAll('[class*="grid"]')
    ).filter((el) =>
      /(^|\s)(sm|md|lg):grid-cols-\d+/.test(el.getAttribute('class') ?? '')
    );
    expect(responsiveGrids.length).toBeGreaterThanOrEqual(3);
    for (const grid of responsiveGrids) {
      expect(grid.classList.contains('grid-cols-1')).toBe(true);
    }
  });

  describe('savings card', () => {
    const cdt: SavingsPocket = {
      id: 'p1',
      name: 'CDT banco',
      kind: 'CDT',
      maturityDate: '2030-12-15',
    };
    const locked = {
      pockets: [cdt],
      startingSavings: 900,
      movements: [
        {
          id: 'm1',
          type: 'TRANSFER' as const,
          amount: 700,
          date: '2030-01-05',
          reason: 'CDT',
          fromPocketId: 'pocket_fondo',
          toPocketId: 'p1',
        },
      ],
    };

    it('shows the total, what is available and what is locked until its date', () => {
      render(
        <DashboardSection
          {...buildProps({ savings: summarize({ ...locked, today: '2030-06-01' }) })}
        />
      );
      const card = screen.getByRole('region', { name: 'Tus ahorros' });
      for (const text of ['$900', '$200', '$700', 'Vence el 15 dic 2030']) {
        expect(within(card).getByText(text)).toBeInTheDocument();
      }
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    it('warns 30 days before a CDT matures', () => {
      render(
        <DashboardSection {...buildProps({ savings: summarize(locked) })} />
      );
      expect(screen.getByRole('status')).toHaveTextContent(
        'CDT banco ($700): vence en 25 días (15 dic 2030).'
      );
    });
  });

  it('should compute the savings rate as ahorro over ingreso', () => {
    render(
      <DashboardSection
        {...buildProps({ totals: { ingreso: 4000, gasto: 1000, ahorro: 500 } })}
      />
    );
    // 500 / 4000 = 12.5% -> rounded to 13%.
    expect(screen.getByText('13%')).toBeInTheDocument();
  });

  it('should show a zero savings rate when there is no income', () => {
    render(
      <DashboardSection
        {...buildProps({ totals: { ingreso: 0, gasto: 0, ahorro: 500 } })}
      />
    );
    expect(
      screen.getByText(/Tasa de ahorro del mes/)
    ).toHaveTextContent('0%');
  });

  it('shows only budgeted categories, counting confirmed spend against the limit', () => {
    const expenses: Expense[] = [
      {
        id: 'e1',
        date: '2024-01-01',
        description: 'Almuerzo',
        amount: 60,
        source: 'INGRESOS',
        paymentMethod: 'DEBITO',
        confirmed: true,
        topicId: 'food',
      },
      {
        id: 'e2',
        date: '2024-01-02',
        description: 'Cena',
        amount: 30,
        source: 'INGRESOS',
        paymentMethod: 'DEBITO',
        confirmed: false,
        topicId: 'food',
      },
      {
        id: 'e3',
        date: '2024-01-03',
        description: 'Renta',
        amount: 800,
        source: 'INGRESOS',
        paymentMethod: 'DEBITO',
        confirmed: true,
        topicId: 'rent',
      },
    ];
    render(<DashboardSection {...buildProps({ expenses })} />);

    const section = screen.getByText(
      'Presupuesto por categoría'
    ).parentElement!;
    // Comida has a monthly limit -> shown. Only confirmed spend counts (60, not 90).
    expect(within(section).getByText('Comida')).toBeInTheDocument();
    // 60 of 100 -> under the warning threshold.
    expect(within(section).getByText('En rumbo')).toBeInTheDocument();
    // Arriendo has no monthly limit -> excluded from the budget view.
    expect(within(section).queryByText('Arriendo')).not.toBeInTheDocument();
  });

  it('should mark a category as exceeded when spend meets or exceeds its monthly limit', () => {
    const expenses: Expense[] = [
      {
        id: 'e1',
        date: '2024-01-01',
        description: 'Overspend',
        amount: 150,
        source: 'INGRESOS',
        paymentMethod: 'DEBITO',
        confirmed: true,
        topicId: 'food',
      },
    ];
    render(<DashboardSection {...buildProps({ expenses })} />);
    // food limit is 100, spend 150 -> exceeded badge.
    expect(screen.getByText('¡Excedido!')).toBeInTheDocument();
  });

  it('should render recent transactions with sign prefixes by flow', () => {
    const recentTransactions = [
      {
        id: 't1',
        flow: 'ingreso' as const,
        topicId: 'salary',
        description: 'Pago',
        amount: 4000,
      },
      {
        id: 't2',
        flow: 'gasto' as const,
        topicId: 'food',
        description: 'Mercado',
        amount: 200,
      },
    ];
    render(<DashboardSection {...buildProps({ recentTransactions })} />);

    const section = screen.getByText('Movimientos recientes').parentElement!;
    expect(within(section).getByText('Pago')).toBeInTheDocument();
    expect(within(section).getByText('Mercado')).toBeInTheDocument();
    // Income prefixed with '+', expense with the minus sign character.
    expect(within(section).getByText(/\+\$4,000/)).toBeInTheDocument();
    expect(within(section).getByText(/−\$200/)).toBeInTheDocument();
  });

  it('should render without crashing when all collections are empty', () => {
    render(<DashboardSection {...buildProps()} />);
    expect(screen.getByText('Tu panorama financiero')).toBeInTheDocument();
  });

  it('lets the user mark an unpaid credit card purchase as crossed directly from the dashboard', () => {
    const onToggleCreditPaid = vi.fn();
    const expenses: Expense[] = [
      {
        id: 'c-unpaid',
        description: 'Mercado Pricesmart',
        amount: 782500,
        topicId: 'food',
        date: '2026-12-12',
        source: 'INGRESOS',
        confirmed: true,
        paymentMethod: 'CREDITO',
      },
    ];

    render(
      <DashboardSection
        {...buildProps({ expenses, allExpenses: expenses, onToggleCreditPaid })}
      />
    );

    const crossButton = screen.getByRole('button', {
      name: /Cruzar Mercado Pricesmart/i,
    });
    fireEvent.click(crossButton);
    expect(onToggleCreditPaid).toHaveBeenCalledWith('c-unpaid');
  });
});
