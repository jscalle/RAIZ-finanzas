import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import EditPendingTransactionModal from '../components/EditPendingTransactionModal';
import { PendingTransaction, Topic } from '../types';

describe('EditPendingTransactionModal', () => {
  const topics: Topic[] = [
    {
      id: 'topic_salud',
      name: 'Salud e Imprevistos',
      color: '#ef4444',
      icon: 'Heart',
      type: 'EXPENSE',
    },
  ];

  const pendingTx: PendingTransaction = {
    id: 'ios_1',
    spaceId: 'espacio_demo',
    type: 'EXPENSE',
    amount: 350000,
    currency: 'COP',
    description: 'Tiquete aéreo',
    category: 'Salud e Imprevistos',
    topicId: 'topic_salud',
    date: '2026-11-23',
    explanation: 'Movimiento detectado',
    status: 'PENDING',
    source: 'SMS_WEBHOOK',
    createdAt: '2026-11-23T12:00:00.000Z',
    paymentMethod: 'DEBITO',
  };

  it('allows selecting AHORROS as funding source for pending expenses', () => {
    const onSave = vi.fn();
    render(
      <EditPendingTransactionModal
        pendingTx={pendingTx}
        topics={topics}
        isOpen={true}
        onClose={vi.fn()}
        onSave={onSave}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Ver más' }));
    fireEvent.click(screen.getByRole('button', { name: /Ahorros/i }));
    fireEvent.click(screen.getByRole('button', { name: /Guardar e Ingresar/i }));

    expect(onSave).toHaveBeenCalledWith(
      pendingTx,
      expect.objectContaining({
        type: 'EXPENSE',
        amount: 350000,
        topicId: 'topic_salud',
        fundingSource: 'AHORROS',
      })
    );
  });
});
