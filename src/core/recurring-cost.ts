import { calculatePropertyValueAtMonth } from './property.js';
export function growMonthlyAmount(amount: number, growth: number, month: number): number {
  if (month < 1) throw new RangeError('Month must start at 1');
  return calculatePropertyValueAtMonth(amount, growth, month - 1);
}
