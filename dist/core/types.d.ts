export type TransactionCostRule = {
    mode: 'fixed_amount';
    amountYen: number;
} | {
    mode: 'percentage';
    rate: number;
} | {
    mode: 'combined';
    amountYen: number;
    rate: number;
};
export interface ResolvedEngineInput {
    purchasePriceYen: number;
    downPaymentYen: number;
    annualMortgageRate: number;
    mortgageTermMonths: number;
    initialLiquidAssetsYen: number;
    rentalInitialCostsYen: number;
    annualHousePriceGrowth: number;
    propertyDepreciation?: {
        landShareRate: number;
        remainingMonths: number;
    };
    annualAlternativeReturn: number;
    annualRentGrowth: number;
    annualOwnershipCostGrowth: number;
    comparableRentMonthlyYen: number;
    managementFeeMonthlyYen: number;
    repairReserveMonthlyYen: number;
    maintenanceMonthlyYen: number;
    propertyTaxMonthlyYen: number;
    insuranceMonthlyYen: number;
    holdingPeriodMonths: number;
    purchaseCostRule: TransactionCostRule;
    sellingCostRule: TransactionCostRule;
}
export interface SimulationOptions {
    simulationHorizonMonths: number;
    checkpointMonths: number[];
    includeMonthlyTimeSeries?: boolean;
    calculateBreakEven?: boolean;
}
export interface CashFlow {
    buyHousingOutflowYen: number;
    rentHousingOutflowYen: number;
    mortgagePaymentYen: number;
    interestYen: number;
    principalYen: number;
    sharedHousingBudgetYen?: number;
}
export interface MonthlyState extends CashFlow {
    month: number;
    mortgageBalanceYen: number;
    propertyValueYen: number;
    sellingCostsYen: number;
    saleProceedsYen: number;
    buyPortfolioYen: number;
    rentPortfolioYen: number;
    buyNetWorthYen: number;
    rentNetWorthYen: number;
    buyMinusRentYen: number;
    buyEconomicCostYen: number;
    rentEconomicCostYen: number;
}
