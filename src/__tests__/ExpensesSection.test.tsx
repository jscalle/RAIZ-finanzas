import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import ExpensesSection from '../components/ExpensesSection';
import { Topic, Expense } from '../types';

describe('ExpensesSection', () => {
  const mockTopics: Topic[] = [
    {
      id: 'cat-1',
      name: 'Comida',
      color: '#ff0000',
      icon: 'Utensils',
      type: 'EXPENSE',
    },
  ];

  const mockExpenses: Expense[] = [
    {
      id: 'exp-1',
      description: 'Supermercado',
      amount: 50000,
      topicId: 'cat-1',
      date: '2026-08-25',
      confirmed: true,
      paymentMethod: 'DEBITO',
      source: 'INGRESOS',
    },
  ];

  const formatCurrency = (amt: number) => `$${amt.toLocaleString('es-CO')}`;

  it('renders expenses header and total amount', () => {
    render(
      <ExpensesSection
        expenses={mockExpenses}
        topics={mockTopics}
        onAddExpense={vi.fn()}
        onEditExpense={vi.fn()}
        onDeleteExpense={vi.fn()}
        onToggleConfirmExpense={vi.fn()}
        formatCurrency={formatCurrency}
      />
    );

    expect(screen.getByText('Control de Gastos')).toBeInTheDocument();
    // Rendered once in the desktop table and once in the mobile list.
    expect(screen.getAllByText('Supermercado')).toHaveLength(2);
  });

  it('calls onDeleteExpense when delete button is clicked', () => {
    const onDelete = vi.fn();
    render(
      <ExpensesSection
        expenses={mockExpenses}
        topics={mockTopics}
        onAddExpense={vi.fn()}
        onEditExpense={vi.fn()}
        onDeleteExpense={onDelete}
        onToggleConfirmExpense={vi.fn()}
        formatCurrency={formatCurrency}
      />
    );

    const deleteBtn = screen.getByTitle('Eliminar gasto');
    fireEvent.click(deleteBtn);
    expect(onDelete).toHaveBeenCalledWith('exp-1');
  });

  it('filters expenses by category via select and quick chips, hiding other categories', () => {
    const multiTopics: Topic[] = [
      { id: 't_food', name: 'Alimentación', color: '#f59e0b', icon: 'Utensils', type: 'EXPENSE' },
      { id: 't_tennis', name: 'Tenis', color: '#10b981', icon: 'Trophy', type: 'EXPENSE' },
      { id: 't_empty', name: 'Transporte', color: '#3b82f6', icon: 'Car', type: 'EXPENSE' },
    ];
    const multiExpenses: Expense[] = [
      {
        id: 'e1',
        description: 'Mercado SuperMu',
        amount: 190000,
        topicId: 't_food',
        date: '2026-11-10',
        confirmed: true,
        paymentMethod: 'DEBITO',
        source: 'INGRESOS',
      },
      {
        id: 'e2',
        description: 'Cancha de tenis',
        amount: 70000,
        topicId: 't_tennis',
        date: '2026-11-12',
        confirmed: true,
        paymentMethod: 'DEBITO',
        source: 'INGRESOS',
      },
    ];

    render(
      <ExpensesSection
        expenses={multiExpenses}
        topics={multiTopics}
        onAddExpense={vi.fn()}
        onEditExpense={vi.fn()}
        onDeleteExpense={vi.fn()}
        onToggleConfirmExpense={vi.fn()}
        formatCurrency={formatCurrency}
      />
    );

    const select = screen.getByLabelText('Filtrar gastos por categoría');
    fireEvent.change(select, { target: { value: 't_food' } });

    expect(screen.getAllByText('Mercado SuperMu')).toHaveLength(2);
    expect(screen.queryByText('Cancha de tenis')).toBeNull();

    // Switch via quick chip to Tenis
    const filterBar = screen.getByTestId('expenses-category-filter');
    fireEvent.click(within(filterBar).getByRole('button', { name: /Tenis/i }));
    expect(screen.getAllByText('Cancha de tenis')).toHaveLength(2);
    expect(screen.queryByText('Mercado SuperMu')).toBeNull();

    // Selecting an empty category shows clear empty state and reset button
    fireEvent.change(select, { target: { value: 't_empty' } });
    expect(screen.queryByText('Cancha de tenis')).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: /Ver todas las categorías/i })[0]);
    expect(screen.getAllByText('Mercado SuperMu')).toHaveLength(2);
    expect(screen.getAllByText('Cancha de tenis')).toHaveLength(2);
  });

  it('filters expenses by day via date input and quick chips, combining with category filter', () => {
    const multiTopics: Topic[] = [
      { id: 't_food', name: 'Alimentación', color: '#f59e0b', icon: 'Utensils', type: 'EXPENSE' },
      { id: 't_tennis', name: 'Tenis', color: '#10b981', icon: 'Trophy', type: 'EXPENSE' },
    ];
    const multiExpenses: Expense[] = [
      {
        id: 'e1',
        description: 'Desayuno',
        amount: 25000,
        topicId: 't_food',
        date: '2026-11-10',
        confirmed: true,
        paymentMethod: 'DEBITO',
        source: 'INGRESOS',
      },
      {
        id: 'e2',
        description: 'Almuerzo',
        amount: 40000,
        topicId: 't_food',
        date: '2026-11-12',
        confirmed: true,
        paymentMethod: 'DEBITO',
        source: 'INGRESOS',
      },
      {
        id: 'e3',
        description: 'Cancha nocturna',
        amount: 70000,
        topicId: 't_tennis',
        date: '2026-11-12',
        confirmed: true,
        paymentMethod: 'DEBITO',
        source: 'INGRESOS',
      },
    ];

    const { rerender } = render(
      <ExpensesSection
        expenses={multiExpenses}
        topics={multiTopics}
        activeMonth="2026-11"
        onAddExpense={vi.fn()}
        onEditExpense={vi.fn()}
        onDeleteExpense={vi.fn()}
        onToggleConfirmExpense={vi.fn()}
        formatCurrency={formatCurrency}
      />
    );

    const dayInput = screen.getByLabelText('Filtrar gastos por día');
    expect(dayInput).toHaveAttribute('min', '2026-11-01');
    expect(dayInput).toHaveAttribute('max', '2026-11-30');

    // Filter by day 2026-11-12 -> shows Almuerzo and Cancha nocturna, hides Desayuno
    fireEvent.change(dayInput, { target: { value: '2026-11-12' } });
    expect(screen.getAllByText('Almuerzo')).toHaveLength(2);
    expect(screen.getAllByText('Cancha nocturna')).toHaveLength(2);
    expect(screen.queryByText('Desayuno')).toBeNull();

    // Combine with category filter -> only Alimentación on 2026-11-12
    const categorySelect = screen.getByLabelText('Filtrar gastos por categoría');
    fireEvent.change(categorySelect, { target: { value: 't_food' } });
    expect(screen.getAllByText('Almuerzo')).toHaveLength(2);
    expect(screen.queryByText('Cancha nocturna')).toBeNull();

    // Clear category, then switch day via quick chip to 10 nov
    fireEvent.change(categorySelect, { target: { value: 'ALL' } });
    const dayFilterBar = screen.getByTestId('expenses-day-filter');
    fireEvent.click(within(dayFilterBar).getByRole('button', { name: /10 nov/i }));
    expect(screen.getAllByText('Desayuno')).toHaveLength(2);
    expect(screen.queryByText('Almuerzo')).toBeNull();

    // Switching activeMonth to another month clears the incompatible selected day
    rerender(
      <ExpensesSection
        expenses={multiExpenses}
        topics={multiTopics}
        activeMonth="2026-12"
        onAddExpense={vi.fn()}
        onEditExpense={vi.fn()}
        onDeleteExpense={vi.fn()}
        onToggleConfirmExpense={vi.fn()}
        formatCurrency={formatCurrency}
      />
    );
    expect((screen.getByLabelText('Filtrar gastos por día') as HTMLInputElement).value).toBe('');
  });

  it('shows credit card crossing status for confirmed CREDITO expenses and triggers onToggleCreditPaid', () => {
    const onToggleCreditPaid = vi.fn();
    const creditExpenses: Expense[] = [
      {
        id: 'c1',
        description: 'Mercado Pricesmart',
        amount: 782500,
        topicId: 'cat-1',
        date: '2026-12-12',
        confirmed: true,
        paymentMethod: 'CREDITO',
        source: 'INGRESOS',
      },
      {
        id: 'c2',
        description: 'Mercado SuperMu',
        amount: 219854,
        topicId: 'cat-1',
        date: '2026-12-12',
        confirmed: true,
        paymentMethod: 'CREDITO',
        source: 'INGRESOS',
        creditPaid: true,
      },
      {
        id: 'd1',
        description: 'Panadería Débito',
        amount: 15000,
        topicId: 'cat-1',
        date: '2026-12-12',
        confirmed: true,
        paymentMethod: 'DEBITO',
        source: 'INGRESOS',
      },
    ];

    render(
      <ExpensesSection
        expenses={creditExpenses}
        topics={mockTopics}
        onAddExpense={vi.fn()}
        onEditExpense={vi.fn()}
        onDeleteExpense={vi.fn()}
        onToggleConfirmExpense={vi.fn()}
        onToggleCreditPaid={onToggleCreditPaid}
        formatCurrency={formatCurrency}
      />
    );

    const table = screen.getByRole('table');
    const uncrossedBtn = within(table).getByRole('button', {
      name: /Sin cruzar TC/i,
    });
    const crossedBtn = within(table).getByRole('button', {
      name: /Cruzada TC/i,
    });
    expect(uncrossedBtn).toBeInTheDocument();
    expect(crossedBtn).toBeInTheDocument();

    fireEvent.click(uncrossedBtn);
    expect(onToggleCreditPaid).toHaveBeenCalledWith('c1');

    fireEvent.click(crossedBtn);
    expect(onToggleCreditPaid).toHaveBeenCalledWith('c2');
  });

  it('names payment, origin and state icons in the table and explains them on hover and focus', () => {
    const onToggle = vi.fn();
    render(
      <ExpensesSection
        expenses={[
          { ...mockExpenses[0], paymentMethod: 'CREDITO', source: 'AHORROS', confirmed: true, creditPaid: false },
        ]}
        topics={mockTopics}
        onAddExpense={vi.fn()}
        onEditExpense={vi.fn()}
        onDeleteExpense={vi.fn()}
        onToggleConfirmExpense={onToggle}
        formatCurrency={formatCurrency}
      />
    );
    const table = within(screen.getByRole('table'));

    fireEvent.mouseEnter(table.getByRole('img', { name: 'Crédito' }));
    expect(screen.getByRole('tooltip')).toHaveTextContent('Compra con tarjeta de crédito');
    fireEvent.mouseLeave(table.getByRole('img', { name: 'Crédito' }));
    expect(screen.queryByRole('tooltip')).toBeNull();

    fireEvent.focus(table.getByRole('img', { name: 'Ahorros' }));
    expect(screen.getByRole('tooltip')).toHaveTextContent('plata ahorrada');
    fireEvent.keyDown(table.getByRole('img', { name: 'Ahorros' }), { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).toBeNull();

    expect(table.getByRole('img', { name: 'Sin cruzar TC' })).toBeInTheDocument();
    fireEvent.click(table.getByRole('button', { name: 'Confirmado' }));
    expect(onToggle).toHaveBeenCalledWith(mockExpenses[0].id);
  });
});
