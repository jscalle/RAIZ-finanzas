import React from 'react';
import { PendingTransaction, Topic } from '../types';
import { normalizeDateToISO } from '../App';
import { MovementDraft, MovementForm } from './MovementForm';

interface EditPendingTransactionModalProps {
  pendingTx: PendingTransaction | null;
  topics: Topic[];
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    pendingTx: PendingTransaction,
    editedData: {
      description: string;
      amount: number;
      topicId: string;
      date: string;
      type: 'EXPENSE' | 'INCOME';
      method: string;
      fundingSource: 'INGRESOS' | 'AHORROS';
    }
  ) => void;
}

function toDraft(tx: PendingTransaction, topics: Topic[]): MovementDraft {
  const type = tx.type === 'INCOME' ? 'INCOME' : 'EXPENSE';
  const topic =
    topics.find((t) => tx.topicId && t.id === tx.topicId) ??
    topics.find((t) => t.name.toLowerCase() === tx.category?.toLowerCase()) ??
    topics.find((t) => t.type === type || t.type === 'BOTH');
  const method = (tx.paymentMethod || '').toUpperCase().trim();
  return {
    type,
    description: tx.description || '',
    amount: tx.amount,
    topicId: topic?.id ?? '',
    date: normalizeDateToISO(tx.date || ''),
    method:
      method === 'EFECTIVO'
        ? 'EFECTIVO'
        : type === 'INCOME'
          ? 'DIGITAL'
          : method === 'CREDITO'
            ? 'CREDITO'
            : 'DEBITO',
    source: tx.fundingSource === 'AHORROS' ? 'AHORROS' : 'INGRESOS',
    confirmed: true,
  };
}

export default function EditPendingTransactionModal({
  pendingTx,
  topics,
  isOpen,
  onClose,
  onSave,
}: EditPendingTransactionModalProps) {
  if (!isOpen || !pendingTx) return null;
  return (
    <MovementForm
      key={pendingTx.id}
      captured
      title="Revisar movimiento"
      submitLabel="Guardar e Ingresar"
      initial={toDraft(pendingTx, topics)}
      topics={topics}
      onClose={onClose}
      onSubmit={({ source, confirmed: _confirmed, ...draft }) =>
        onSave(pendingTx, { ...draft, fundingSource: source })
      }
    />
  );
}
