import { effectiveAnnualToMonthlyRate } from './rates.js';
export function calculatePropertyValueAtMonth(price: number, growth: number, month: number): number {
  if (!Number.isFinite(price) || price < 0 || !Number.isInteger(month) || month < 0 || month > 1200) throw new RangeError('Invalid property/month');
  return price * (1 + effectiveAnnualToMonthlyRate(growth)) ** month;
}
