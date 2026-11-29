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
});
