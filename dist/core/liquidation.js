import { calculateTransactionCost } from './transaction-cost.js';
export function calculateLiquidation(value, debt, rule) {
    if (!Number.isFinite(debt) || debt < 0)
        throw new RangeError('Invalid mortgage balance');
    const sellingCostYen = calculateTransactionCost(rule, value);
    return { propertyValueYen: value, remainingMortgageYen: debt, sellingCostYen, equityBeforeSellingCostYen: value - debt, liquidationEquityYen: value - debt - sellingCostYen };
}
