import { describe, expect, it } from 'vitest';
import { formatMoney, parsePounds, poundsFromPiastres } from '../money';

describe('money', () => {
  it('formats piastres as pounds with Latin digits and the ج suffix', () => {
    expect(formatMoney(21240000)).toBe('212,400 ج');
    expect(formatMoney(45000)).toBe('450 ج');
    expect(formatMoney(0)).toBe('0 ج');
  });
  it('keeps fractions only when there are piastres', () => {
    expect(poundsFromPiastres(12350)).toBe('123.5');
    expect(poundsFromPiastres(100)).toBe('1');
  });
  it('uses a real minus sign for negative amounts', () => {
    expect(formatMoney(-485100)).toBe('−4,851 ج');
  });
  it('parses typed pounds (Latin or Arabic-Indic digits) into piastres', () => {
    expect(parsePounds('450')).toBe(45000);
    expect(parsePounds('1,250.5')).toBe(125050);
    expect(parsePounds('٤٥٠')).toBe(45000);
    expect(parsePounds('abc')).toBeNull();
    expect(parsePounds('')).toBeNull();
  });
});
