import { buildAmortizationSchedule } from './mortgage.js';
import { effectiveAnnualToMonthlyRate } from './rates.js';
import { advancePortfolio, calculateDifferentialContributions } from './investment.js';
import { calculateLiquidation } from './liquidation.js';
import { calculateTransactionCost } from './transaction-cost.js';
import { validateEngineInput } from './validation.js';
export function buildMonthlySimulationPath(input, horizon) {
    validateEngineInput(input);
    if (!Number.isInteger(horizon) || horizon < input.holdingPeriodMonths || horizon > 1200)
        throw new RangeError('Invalid horizon');
    const purchaseCosts = calculateTransactionCost(input.purchaseCostRule, input.purchasePriceYen);
    let balance = input.purchasePriceYen - input.downPaymentYen;
    const schedule = buildAmortizationSchedule(balance, input.annualMortgageRate, input.mortgageTermMonths);
    let buyPortfolio = input.initialLiquidAssetsYen - input.downPaymentYen - purchaseCosts;
    let rentPortfolio = input.initialLiquidAssetsYen - input.rentalInitialCostsYen;
    const factor = (r) => 1 + effectiveAnnualToMonthlyRate(r);
    const pf = factor(input.annualHousePriceGrowth), inf = factor(input.annualAlternativeReturn), rf = factor(input.annualRentGrowth), of = factor(input.annualOwnershipCostGrowth);
    let price = input.purchasePriceYen, rent = input.comparableRentMonthlyYen;
    let costs = input.managementFeeMonthlyYen + input.repairReserveMonthlyYen + input.maintenanceMonthlyYen + (input.propertyTaxMonthlyYen + input.insuranceMonthlyYen);
    let cumulativeBuy = input.downPaymentYen + purchaseCosts, cumulativeRent = input.rentalInitialCostsYen, cumulativePrincipal = 0;
    const series = [];
    function row(month, cash) {
        const liquidation = calculateLiquidation(price, balance, input.sellingCostRule);
        const sellingCosts = liquidation.sellingCostYen;
        const saleProceeds = liquidation.liquidationEquityYen;
        const buyNetWorth = buyPortfolio + saleProceeds, rentNetWorth = rentPortfolio;
        const r = { month, mortgageBalanceYen: balance, propertyValueYen: price, sellingCostsYen: sellingCosts, saleProceedsYen: saleProceeds, buyPortfolioYen: buyPortfolio, rentPortfolioYen: rentPortfolio, buyNetWorthYen: buyNetWorth, rentNetWorthYen: rentNetWorth, buyMinusRentYen: buyNetWorth - rentNetWorth, buyEconomicCostYen: cumulativeBuy - input.downPaymentYen - cumulativePrincipal + sellingCosts, rentEconomicCostYen: cumulativeRent, ...cash };
        if (Object.values(r).some(v => typeof v === 'number' && !Number.isFinite(v)))
            throw Object.assign(new Error('Non-finite simulation'), { code: 5 });
        series.push(r);
    }
    row(0, { buyHousingOutflowYen: 0, rentHousingOutflowYen: 0, mortgagePaymentYen: 0, interestYen: 0, principalYen: 0 });
    for (let m = 1; m <= horizon; m++) {
        const mortgageRow = schedule[m - 1];
        const interest = mortgageRow?.interestYen ?? 0;
        const paid = mortgageRow?.paymentYen ?? 0;
        const principal = mortgageRow?.principalYen ?? 0;
        balance = mortgageRow?.closingBalanceYen ?? 0;
        const buyOut = paid + costs, budget = Math.max(buyOut, rent);
        const contributions = calculateDifferentialContributions(buyOut, rent);
        buyPortfolio = advancePortfolio(buyPortfolio, inf - 1, contributions.buyerContributionYen).closingBalanceYen;
        rentPortfolio = advancePortfolio(rentPortfolio, inf - 1, contributions.renterContributionYen).closingBalanceYen;
        const depreciation = input.propertyDepreciation;
        price = depreciation ? input.purchasePriceYen * (depreciation.landShareRate + (1 - depreciation.landShareRate) * Math.max(0, 1 - m / depreciation.remainingMonths)) : price * pf;
        cumulativeBuy += buyOut;
        cumulativeRent += rent;
        cumulativePrincipal += principal;
        row(m, { buyHousingOutflowYen: buyOut, rentHousingOutflowYen: rent, mortgagePaymentYen: paid, interestYen: interest, principalYen: principal, sharedHousingBudgetYen: budget });
        rent *= rf;
        costs *= of;
    }
    return series;
}
