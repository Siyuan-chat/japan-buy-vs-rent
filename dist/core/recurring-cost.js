import { calculatePropertyValueAtMonth } from './property.js';
export function growMonthlyAmount(amount, growth, month) {
    if (month < 1)
        throw new RangeError('Month must start at 1');
    return calculatePropertyValueAtMonth(amount, growth, month - 1);
}
