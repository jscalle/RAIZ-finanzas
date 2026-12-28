import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import React from 'react';
import { DayGroups, formatDay } from './DayGroups';

describe('DayGroups', () => {
  it('groups records under their day with the day summary', () => {
    render(
      <DayGroups
        items={[
          { id: 'b', date: '2030-02-01', amount: 7 },
          { id: 'a', date: '2030-02-02', amount: 5 },
          { id: 'c', date: '2030-02-02', amount: 10 },
        ]}
        getDate={(i) => i.date}
        getSummary={(list) => `total ${list.reduce((s, i) => s + i.amount, 0)}`}
        renderItem={(i) => i.id}
      />
    );
    const day = screen.getByRole('region', { name: formatDay('2030-02-02') });
    expect(within(day).getAllByRole('listitem')).toHaveLength(2);
    expect(within(day).getByText('total 15')).toBeInTheDocument();
    expect(
      screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))
    ).toEqual([formatDay('2030-02-02'), formatDay('2030-02-01')]);
  });

  it('formats ISO dates without shifting the day and keeps other text', () => {
    expect(formatDay('2030-12-01')).toBe('1 dic 2030');
    expect(formatDay('sin fecha')).toBe('sin fecha');
  });
});
