import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import IncomesSection from '../components/IncomesSection';
import { Topic, Income } from '../types';

describe('IncomesSection', () => {
  const mockTopics: Topic[] = [
    {
      id: 'cat-inc-1',
      name: 'Salario',
      color: '#00ff00',
      icon: 'Briefcase',
      type: 'INCOME',
    },
  ];

  const mockIncomes: Income[] = [
    {
      id: 'inc-1',
      description: 'Nómina Mensual',
      amount: 2500000,
      topicId: 'cat-inc-1',
      date: '2026-08-25',
      confirmed: true,
    },
  ];

  const formatCurrency = (amt: number) => `$${amt.toLocaleString('es-CO')}`;

  it('renders incomes header and transaction details', () => {
    render(
      <IncomesSection
        incomes={mockIncomes}
        withdrawals={[]}
        topics={mockTopics}
        cashPool={0}
        onAddIncome={vi.fn()}
        onEditIncome={vi.fn()}
        onDeleteIncome={vi.fn()}
        onToggleConfirmIncome={vi.fn()}
        onAddWithdrawal={vi.fn()}
        onEditWithdrawal={vi.fn()}
        onDeleteWithdrawal={vi.fn()}
        formatCurrency={formatCurrency}
      />
    );

    expect(screen.getByText('Gestión de Ingresos')).toBeInTheDocument();
    // Rendered once in the desktop table and once in the mobile list.
    expect(screen.getAllByText('Nómina Mensual')).toHaveLength(2);
  });

  it('calls onDeleteIncome when delete button is clicked', () => {
    const onDelete = vi.fn();
    render(
      <IncomesSection
        incomes={mockIncomes}
        withdrawals={[]}
        topics={mockTopics}
        cashPool={0}
        onAddIncome={vi.fn()}
        onEditIncome={vi.fn()}
        onDeleteIncome={onDelete}
        onToggleConfirmIncome={vi.fn()}
        onAddWithdrawal={vi.fn()}
        onEditWithdrawal={vi.fn()}
        onDeleteWithdrawal={vi.fn()}
        formatCurrency={formatCurrency}
      />
    );

    const deleteBtn = screen.getByTitle('Eliminar ingreso');
    fireEvent.click(deleteBtn);
    expect(onDelete).toHaveBeenCalledWith('inc-1');
  });

  it('filters incomes by category and restores all when cleared', () => {
    const multiTopics: Topic[] = [
      { id: 't_sal', name: 'Salario', color: '#10b981', icon: 'Briefcase', type: 'INCOME' },
      { id: 't_bonus', name: 'Freelance', color: '#06b6d4', icon: 'Zap', type: 'INCOME' },
    ];
    const multiIncomes: Income[] = [
      {
        id: 'i1',
        description: 'Nómina Quincena',
        amount: 4000000,
        topicId: 't_sal',
        date: '2026-11-20',
        confirmed: true,
      },
      {
        id: 'i2',
        description: 'Consultoría Web',
        amount: 800000,
        topicId: 't_bonus',
        date: '2026-11-22',
        confirmed: true,
      },
    ];

    render(
      <IncomesSection
        incomes={multiIncomes}
        withdrawals={[]}
        topics={multiTopics}
        cashPool={0}
        onAddIncome={vi.fn()}
        onEditIncome={vi.fn()}
        onDeleteIncome={vi.fn()}
        onToggleConfirmIncome={vi.fn()}
        onAddWithdrawal={vi.fn()}
        onEditWithdrawal={vi.fn()}
        onDeleteWithdrawal={vi.fn()}
        formatCurrency={formatCurrency}
      />
    );

    const select = screen.getByLabelText('Filtrar ingresos por categoría');
    fireEvent.change(select, { target: { value: 't_bonus' } });

    expect(screen.getAllByText('Consultoría Web')).toHaveLength(2);
    expect(screen.queryByText('Nómina Quincena')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Limpiar/i }));
    expect(screen.getAllByText('Nómina Quincena')).toHaveLength(2);
    expect(screen.getAllByText('Consultoría Web')).toHaveLength(2);
  });
});
