import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MovementDraft, MovementForm } from './MovementForm';
import { Topic } from '../types';

const topics: Topic[] = [
  {
    id: 'food',
    name: 'Comida',
    type: 'EXPENSE',
    icon: 'Utensils',
    color: 'amber',
  },
  { id: 'fun', name: 'Ocio', type: 'EXPENSE', icon: 'Sparkles', color: 'blue' },
  {
    id: 'pay',
    name: 'Salario',
    type: 'INCOME',
    icon: 'Briefcase',
    color: 'cyan',
  },
];
const blank: MovementDraft = {
  type: 'EXPENSE',
  description: '',
  amount: 0,
  topicId: 'food',
  date: '2030-02-01',
  method: 'DEBITO',
  source: 'INGRESOS',
  confirmed: true,
};

function setup(props: Partial<React.ComponentProps<typeof MovementForm>> = {}) {
  const onSubmit = vi.fn();
  render(
    <MovementForm
      title="Registrar Gasto"
      submitLabel="Guardar"
      initial={blank}
      topics={topics}
      onSubmit={onSubmit}
      onClose={vi.fn()}
      {...props}
    />
  );
  return onSubmit;
}
const fields = () => screen.getAllByRole('textbox') as HTMLInputElement[];
const type = (index: number, value: string) => {
  fireEvent.change(fields()[index], { target: { value } });
  fireEvent.blur(fields()[index]);
};
const click = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));

describe('MovementForm', () => {
  it.each([
    ['Almuerzo', '25000'],
    ['25000', 'Almuerzo'],
  ])(
    'saves the same movement when typed as "%s" then "%s"',
    (first, second) => {
      const onSubmit = setup();
      type(0, first);
      type(1, second);
      fireEvent.change(screen.getByLabelText('Categoría'), {
        target: { value: 'fun' },
      });
      click('Guardar');
      expect(onSubmit).toHaveBeenCalledWith({
        ...blank,
        description: 'Almuerzo',
        amount: 25000,
        topicId: 'fun',
      });
    }
  );

  it('relabels the empty field as soon as the first one is a number', () => {
    setup();
    type(0, '25000');
    expect(fields()[0]).toHaveAccessibleName('Valor');
    expect(fields()[0]).toHaveValue('25.000');
    expect(fields()[1]).toHaveAccessibleName('Descripción');
    expect(fields()[1]).toHaveAttribute('inputmode', 'text');
  });

  it('says what is missing instead of saving', () => {
    const onSubmit = setup();
    type(0, 'Almuerzo');
    click('Guardar');
    expect(screen.getByRole('alert')).toHaveTextContent('Falta el valor');
    type(0, '25000');
    click('Guardar');
    expect(screen.getByRole('alert')).toHaveTextContent('Falta la descripción');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows payment and origin when registering by hand and keeps the date under "Ver más"', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Débito' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Ahorros' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Fecha')).toBeNull();
    expect(screen.getByTestId('hidden-details')).toHaveTextContent(
      '1 feb 2030'
    );
    click('Ver más');
    expect(screen.getByLabelText('Fecha')).toHaveValue('2030-02-01');
  });

  it('shows only three fields for captured movements, with the rest summarized and editable', () => {
    const onSubmit = setup({
      captured: true,
      initial: {
        ...blank,
        description: 'Cine',
        amount: 45072.5,
        method: 'CREDITO',
      },
    });
    expect(screen.queryByRole('button', { name: 'Crédito' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ahorros' })).toBeNull();
    expect(screen.getByTestId('hidden-details')).toHaveTextContent(
      'Gasto · Crédito · Sale de ingresos · 1 feb 2030'
    );
    click('Ver más');
    click('Ingreso');
    click('Guardar');
    expect(onSubmit).toHaveBeenCalledWith({
      ...blank,
      type: 'INCOME',
      description: 'Cine',
      amount: 45072.5,
      topicId: 'pay',
      method: 'DIGITAL',
    });
  });
});
