import type { TransactionCostRule } from './types.js';
import { calculateTransactionCost } from './transaction-cost.js';
export function calculateLiquidation(value: number, debt: number, rule: TransactionCostRule) {
  if (!Number.isFinite(debt) || debt < 0) throw new RangeError('Invalid mortgage balance');
  const sellingCostYen = calculateTransactionCost(rule, value);
  return {propertyValueYen: value, remainingMortgageYen: debt, sellingCostYen, equityBeforeSellingCostYen: value-debt, liquidationEquityYen: value-debt-sellingCostYen};
}
