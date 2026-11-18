import { calculateTransactionCost } from './transaction-cost.js';
import { invalid } from './errors.js';
export function validateEngineInput(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        invalid('input', 'Expected a calculation input object');
    const input = value;
    const money = ['purchasePriceYen', 'downPaymentYen', 'managementFeeMonthlyYen', 'repairReserveMonthlyYen', 'propertyTaxMonthlyYen', 'insuranceMonthlyYen', 'maintenanceMonthlyYen', 'comparableRentMonthlyYen', 'rentalInitialCostsYen', 'initialLiquidAssetsYen'];
    for (const k of money) {
        const n = input[k];
        if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > 1e15)
            invalid(k, 'Expected a finite yen amount between 0 and 1e15');
    }
    const price = input.purchasePriceYen, down = input.downPaymentYen;
    if (price <= 0)
        invalid('purchasePriceYen', 'Purchase price must be positive');
    if (down > price)
        invalid('downPaymentYen', 'Down payment exceeds purchase price');
    for (const k of ['annualAlternativeReturn', 'annualHousePriceGrowth', 'annualRentGrowth', 'annualOwnershipCostGrowth']) {
        const n = input[k];
        if (typeof n !== 'number' || !Number.isFinite(n) || n <= -1 || n > 1)
            invalid(k, 'Expected an annual decimal rate greater than -1 and at most 1');
    }
    const rate = input.annualMortgageRate;
    if (input.propertyDepreciation !== undefined) {
        const d = input.propertyDepreciation;
        if (!d || typeof d !== 'object' || Array.isArray(d))
            invalid('propertyDepreciation', 'Expected land share and remaining building months');
        if (typeof d.landShareRate !== 'number' || !Number.isFinite(d.landShareRate) || d.landShareRate < 0 || d.landShareRate > 1)
            invalid('propertyDepreciation.landShareRate', 'Land share must be between zero and one');
        if (typeof d.remainingMonths !== 'number' || !Number.isInteger(d.remainingMonths) || d.remainingMonths < 1 || d.remainingMonths > 1200)
            invalid('propertyDepreciation.remainingMonths', 'Expected remaining months between 1 and 1200');
        if (input.annualHousePriceGrowth !== 0)
            invalid('annualHousePriceGrowth', 'Depreciation mode does not combine with a market-price growth rate');
    }
    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0 || rate > 1)
        invalid('annualMortgageRate', 'Expected a mortgage decimal rate between 0 and 1');
    for (const k of ['mortgageTermMonths', 'holdingPeriodMonths']) {
        const n = input[k];
        if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > 1200)
            invalid(k, 'Expected an integer month count between 1 and 1200');
    }
    for (const k of ['purchaseCostRule', 'sellingCostRule']) {
        try {
            calculateTransactionCost(input[k], price);
        }
        catch {
            invalid(k, 'Expected a valid fixed, percentage or combined transaction cost rule');
        }
    }
    const costs = calculateTransactionCost(input.purchaseCostRule, price);
    if (input.initialLiquidAssetsYen < down + costs || input.initialLiquidAssetsYen < input.rentalInitialCostsYen)
        invalid('initialLiquidAssetsYen', 'Initial assets must cover upfront costs for both alternatives');
}
export function validateSimulationOptions(value, holdingPeriodMonths) {
    const fail = (field, message) => invalid(field, message, 'INVALID_OPTIONS');
    if (!value || typeof value !== 'object' || Array.isArray(value))
        fail('options', 'Expected simulation options object');
    const options = value;
    const horizon = options.simulationHorizonMonths;
    if (typeof horizon !== 'number' || !Number.isInteger(horizon) || horizon < holdingPeriodMonths || horizon > 1200)
        fail('simulationHorizonMonths', 'Horizon must cover the holding period and be at most 1200 months');
    if (!Array.isArray(options.checkpointMonths) || !options.checkpointMonths.every(m => typeof m === 'number' && Number.isInteger(m) && m >= 0 && m <= horizon))
        fail('checkpointMonths', 'Checkpoints must be integer months within the simulation horizon');
    for (const key of ['includeMonthlyTimeSeries', 'calculateBreakEven'])
        if (options[key] !== undefined && typeof options[key] !== 'boolean')
            fail(key, 'Expected a boolean');
}
