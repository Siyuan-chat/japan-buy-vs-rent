import test from 'node:test';
import assert from 'node:assert/strict';
import { runSimulation } from '../dist/core/index.js';
const base={purchasePriceYen:1200,downPaymentYen:0,initialLiquidAssetsYen:2000,rentalInitialCostsYen:0,annualMortgageRate:0,mortgageTermMonths:12,annualHousePriceGrowth:0,annualAlternativeReturn:0,annualRentGrowth:0,annualOwnershipCostGrowth:0,comparableRentMonthlyYen:100,managementFeeMonthlyYen:0,repairReserveMonthlyYen:0,maintenanceMonthlyYen:0,propertyTaxMonthlyYen:0,insuranceMonthlyYen:0,holdingPeriodMonths:12,purchaseCostRule:{mode:'fixed_amount',amountYen:0},sellingCostRule:{mode:'fixed_amount',amountYen:0}};
const near=(a,b)=>assert.ok(Math.abs(a-b)<.000001,`${a} != ${b}`);
test('known cash purchase isolates down-payment opportunity cost and month-end savings',()=>{
  const r=runSimulation({...base,downPaymentYen:1200,annualAlternativeReturn:1.01**12-1,holdingPeriodMonths:1});
  near(r.decision.buyPortfolioYen,908);near(r.decision.rentPortfolioYen,2020);near(r.decision.buyMinusRentYen,88);
  assert.equal(r.decision.buyEconomicCostYen,0);
});
test('month-zero down payment changes liquidity but is not a second economic loss',()=>{
  for(const down of [0,300,1200]) {
    const r=runSimulation({...base,downPaymentYen:down,rentalInitialCostsYen:20,purchaseCostRule:{mode:'fixed_amount',amountYen:50},sellingCostRule:{mode:'combined',rate:.1,amountYen:10}});
    near(r.timeSeries[0].buyMinusRentYen,-160);
    near(r.decision.buyEconomicCostYen,180);
  }
});
test('real financial path can start ahead, lose the lead and recover at month 79',()=>{
  const r=runSimulation({...base,purchasePriceYen:10000,initialLiquidAssetsYen:20000,rentalInitialCostsYen:1000,annualMortgageRate:.12,mortgageTermMonths:60,comparableRentMonthlyYen:50,managementFeeMonthlyYen:20,holdingPeriodMonths:120});
  assert.ok(r.timeSeries[0].buyMinusRentYen>0);
  assert.ok(r.timeSeries.some(x=>x.buyMinusRentYen<0));
  assert.deepEqual(r.breakEven,{alreadyAheadAtMonthZero:true,firstCrossingMonth:79,sustainedCrossingMonth:79,transitions:2});
});
