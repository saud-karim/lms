import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { FilterChips } from '../primitives';

function Harness({ onChange }: { onChange: (v: string) => void }) {
  const [v, setV] = useState('all');
  return (
    <FilterChips label="الحالة" value={v} onChange={(x) => { setV(x); onChange(x); }}
      options={[{ value: 'all', label: 'الكل', count: 2740 }, { value: 'risk', label: 'في خطر', count: 38 }]} />
  );
}

describe('FilterChips', () => {
  it('exposes a labelled group of toggle buttons with formatted counts', () => {
    render(<Harness onChange={() => {}} />);
    expect(screen.getByRole('group', { name: 'الحالة' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /الكل/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /الكل/ })).toHaveTextContent('2,740');
  });
  it('moves the pressed state to the picked chip', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: /في خطر/ }));
    expect(onChange).toHaveBeenCalledWith('risk');
    expect(screen.getByRole('button', { name: /في خطر/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /الكل/ })).toHaveAttribute('aria-pressed', 'false');
  });
});
