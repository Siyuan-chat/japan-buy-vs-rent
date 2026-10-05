import type { TransactionCostRule } from './types.js';
export declare function calculateLiquidation(value: number, debt: number, rule: TransactionCostRule): {
    propertyValueYen: number;
    remainingMortgageYen: number;
    sellingCostYen: number;
    equityBeforeSellingCostYen: number;
    liquidationEquityYen: number;
};
