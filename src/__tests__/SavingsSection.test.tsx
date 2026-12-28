import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';
import SavingsSection from '../components/SavingsSection';
import { summarizeSavings } from '../lib/savingsPockets';
import {
  Expense,
  SavingContribution,
  SavingGoal,
  SavingsMovement,
  SavingsPocket,
  Topic,
} from '../types';

const topics: Topic[] = [
  {
    id: 'cat-save-1',
    name: 'Ahorros',
    color: 'blue',
    icon: 'PiggyBank',
    type: 'SAVINGS',
  },
];
const goal: SavingGoal = {
  id: 'g1',
  name: 'Emergencias',
  targetAmount: 1000,
  currentAmount: 500,
  deadline: '2030-12-31',
  topicId: 'cat-save-1',
};
const deposit: SavingContribution = {
  id: 'c1',
  goalId: 'g1',
  amount: 500,
  date: '2030-01-10',
  description: 'Aporte enero',
};
const cdt: SavingsPocket = {
  id: 'p_cdt',
  name: 'CDT banco',
  kind: 'CDT',
  goalId: 'g1',
  maturityDate: '2030-12-15',
};
const trip: Expense = {
  id: 'e1',
  description: 'Viaje corto',
  amount: 200,
  topicId: 'cat-1',
  date: '2030-02-01',
  confirmed: true,
  source: 'AHORROS',
};
const formatCurrency = (amt: number) => `$${amt.toLocaleString('es-CO')}`;

function setup(
  data: {
    pockets?: SavingsPocket[];
    movements?: SavingsMovement[];
    expenses?: Expense[];
  } = {}
) {
  const handlers = {
    onUpdateStartingSavings: vi.fn(),
    onAddGoal: vi.fn(),
    onEditGoal: vi.fn(),
    onDeleteGoal: vi.fn(),
    onAddContribution: vi.fn(),
    onEditContribution: vi.fn(),
    onDeleteContribution: vi.fn(),
    onSavePocket: vi.fn(),
    onDeletePocket: vi.fn(),
    onAddSavingsMovement: vi.fn(),
    onDeleteSavingsMovement: vi.fn(),
  };
  const { pockets = [], movements = [], expenses = [] } = data;
  render(
    <SavingsSection
      goals={[goal]}
      contributions={[deposit]}
      topics={topics}
      startingSavings={0}
      summary={summarizeSavings({
        pockets,
        movements,
        expenses,
        contributions: [deposit],
        goals: [goal],
        startingSavings: 0,
      })}
      savingsMovements={movements}
      savingsExpenses={expenses}
      currentAvailableIncomes={2500}
      formatCurrency={formatCurrency}
      {...handlers}
    />
  );
  return handlers;
}

const type = (label: RegExp | string, value: string) =>
  fireEvent.change(
    within(screen.getByRole('dialog')).getByLabelText(label),
    { target: { value } }
  );
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

describe('SavingsSection', () => {
  it('shows existing savings in the "Fondo" pocket and lowers total and goal by savings-funded expenses', () => {
    setup({ expenses: [trip] });
    expect(screen.getByText('Ahorro total').parentElement).toHaveTextContent(
      '$300'
    );
    expect(screen.getByText('Fondo')).toBeInTheDocument();
    expect(screen.getByText('Viaje corto')).toBeInTheDocument();
    expect(
      within(document.getElementById('goal_card_g1')!).getByText('30.0%')
    ).toBeInTheDocument();
  });

  it('moves money between pockets', () => {
    const h = setup({ pockets: [cdt] });
    fireEvent.click(screen.getByRole('button', { name: 'Mover' }));
    type('Monto', '300');
    type('Fecha', '2030-02-01');
    save();
    expect(h.onAddSavingsMovement).toHaveBeenCalledWith({
      type: 'TRANSFER',
      amount: 300,
      date: '2030-02-01',
      fromPocketId: 'pocket_fondo',
      toPocketId: 'p_cdt',
      reason: 'Movimiento entre bolsillos',
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('cannot move money while there is a single pocket', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Mover' })).toBeDisabled();
  });

  it('asks why money is withdrawn and refuses more than the pocket holds', () => {
    const h = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Retirar' }));
    type('Monto', '900');
    save();
    expect(screen.getByRole('alert')).toHaveTextContent('solo tiene $500');
    type('Monto', '100');
    save();
    expect(screen.getByRole('alert')).toHaveTextContent('para qué se retira');
    type('Motivo', 'Llantas');
    type('Fecha', '2030-02-01');
    type(/Quién lo hizo/, 'Ana');
    save();
    expect(h.onAddSavingsMovement).toHaveBeenCalledExactlyOnceWith({
      type: 'WITHDRAWAL',
      amount: 100,
      date: '2030-02-01',
      fromPocketId: 'pocket_fondo',
      reason: 'Llantas',
      person: 'Ana',
    });
  });

  it('records the difference when a pocket is reconciled to zero', () => {
    const h = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Cuadrar' }));
    type('Fecha', '2030-02-01');
    type('Saldo real', '0');
    expect(screen.getByRole('dialog')).toHaveTextContent('ajuste de −$500');
    save();
    expect(h.onAddSavingsMovement).toHaveBeenCalledWith({
      type: 'ADJUSTMENT',
      amount: -500,
      date: '2030-02-01',
      toPocketId: 'pocket_fondo',
      reason: 'Cuadre con el saldo real',
    });
  });

  it('never reads an unreadable real balance as zero', () => {
    const h = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Cuadrar' }));
    type('Saldo real', 'abc');
    expect(screen.getByRole('dialog')).not.toHaveTextContent('Se registrará');
    save();
    expect(screen.getByRole('alert')).toHaveTextContent('monto válido');
    expect(h.onAddSavingsMovement).not.toHaveBeenCalled();
  });

  it('creates a CDT only when it says when it matures', () => {
    const h = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo bolsillo' }));
    type('Nombre', 'CDT banco');
    type('Tipo', 'CDT');
    type('Responsable', 'Ana');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar bolsillo' }));
    expect(screen.getByRole('alert')).toHaveTextContent('cuándo vence');
    type('Vence', '2030-12-15');
    type(/Tasa/, '9,5');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar bolsillo' }));
    expect(h.onSavePocket).toHaveBeenCalledWith({
      id: expect.stringMatching(/^pocket_/),
      name: 'CDT banco',
      kind: 'CDT',
      owner: 'Ana',
      goalId: 'g1',
      maturityDate: '2030-12-15',
      annualRate: 9.5,
    });
  });

  it('sends a deposit to the chosen pocket', () => {
    const h = setup({ pockets: [cdt] });
    fireEvent.click(screen.getByRole('button', { name: 'Depositar' }));
    fireEvent.change(screen.getByLabelText('Bolsillo'), {
      target: { value: 'p_cdt' },
    });
    fireEvent.change(screen.getByPlaceholderText('0.00'), {
      target: { value: '50' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar Aporte' }));
    expect(h.onAddContribution).toHaveBeenCalledWith(
      'g1',
      50,
      'Aporte a meta de ahorro',
      expect.any(String),
      true,
      'p_cdt'
    );
  });
});
