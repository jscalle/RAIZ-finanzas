import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import SavingsSection from '../components/SavingsSection';
import { Topic } from '../types';

describe('SavingsSection', () => {
  const mockTopics: Topic[] = [
    {
      id: 'cat-save-1',
      name: 'Fondo Emergencia',
      color: '#0000ff',
      icon: 'PiggyBank',
      type: 'EXPENSE',
    },
  ];

  const formatCurrency = (amt: number) => `$${amt.toLocaleString('es-CO')}`;

  it('renders savings section correctly', () => {
    render(
      <SavingsSection
        goals={[]}
        contributions={[]}
        topics={mockTopics}
        startingSavings={1000000}
        currentAvailableIncomes={2500000}
        onUpdateStartingSavings={vi.fn()}
        onAddGoal={vi.fn()}
        onEditGoal={vi.fn()}
        onDeleteGoal={vi.fn()}
        onAddContribution={vi.fn()}
        onEditContribution={vi.fn()}
        onDeleteContribution={vi.fn()}
        formatCurrency={formatCurrency}
      />
    );

    expect(screen.getByText('Plan de Ahorros y Metas')).toBeInTheDocument();
  });

  it('deducts expenses funded from AHORROS from Fondo Total Disponible and lists them', () => {
    render(
      <SavingsSection
        goals={[]}
        contributions={[]}
        topics={mockTopics}
        startingSavings={0}
        totalContributions={4500000}
        expensesFromSavings={3588743}
        savingsExpenses={[
          {
            id: 'exp-sav-1',
            description: 'Tiquete viaje',
            amount: 3588743,
            topicId: 'cat-save-1',
            date: '2026-11-23',
            confirmed: true,
            paymentMethod: 'EFECTIVO',
            source: 'AHORROS',
          },
        ]}
        currentAvailableIncomes={2200000}
        onUpdateStartingSavings={vi.fn()}
        onAddGoal={vi.fn()}
        onEditGoal={vi.fn()}
        onDeleteGoal={vi.fn()}
        onAddContribution={vi.fn()}
        onEditContribution={vi.fn()}
        onDeleteContribution={vi.fn()}
        formatCurrency={formatCurrency}
      />
    );

    expect(screen.getByText('Fondo Total Disponible')).toBeInTheDocument();
    expect(screen.getByText('$911.257')).toBeInTheDocument();
    expect(screen.getByText('Tiquete viaje')).toBeInTheDocument();
  });
});
