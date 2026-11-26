import { egp, num, pct } from '../format';

describe('format (Latin digits)', () => {
  it('formats piastres as pounds', () => {
    expect(egp(125000)).toBe('1,250 ج');
    expect(egp(1050)).toBe('10.50 ج');
  });
  it('uses Latin digits', () => {
    expect(num(1234567)).toBe('1,234,567');
    expect(pct(87.4)).toBe('87%');
  });
});
