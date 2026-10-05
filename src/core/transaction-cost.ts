import type { TransactionCostRule } from './types.js';
export function calculateTransactionCost(rule: TransactionCostRule, value: number): number {
  if (!rule || !['fixed_amount','percentage','combined'].includes(rule.mode) || !Number.isFinite(value) || value < 0) throw new RangeError('Invalid transaction cost');
  const amount = rule.mode === 'percentage' ? 0 : rule.amountYen;
  const rate = rule.mode === 'fixed_amount' ? 0 : rule.rate;
  if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(rate) || rate < 0 || rate > 1) throw new RangeError('Invalid transaction rule');
  return value * rate + amount;
}
