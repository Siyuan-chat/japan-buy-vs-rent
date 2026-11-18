export const groups = [
  ['房屋与资金', [
    ['purchasePriceYen','购买价格','円'], ['downPaymentYen','首付','円'],
    ['initialLiquidAssetsYen','双方初始可投资资产','円',true],
    ['purchaseCostsYen','买入交易成本','円'], ['rentalInitialCostsYen','租房初始成本（不可退还）','円'],
  ]],
  ['贷款与住房支出', [
    ['annualMortgageRate','房贷年利率','%'], ['mortgageTermMonths','贷款期限','个月'],
    ['comparableRentMonthlyYen','每月租房总支出（含必缴费用）','円 / 月',true],
    ['managementFeeMonthlyYen','管理费','円 / 月'], ['repairReserveMonthlyYen','修缮积立金','円 / 月'],
    ['annualPropertyTaxYen','房产税','円 / 年'], ['annualInsuranceYen','保险','円 / 年'],
    ['maintenanceMonthlyYen','其他维护支出','円 / 月',true],
  ]],
  ['卖出成本', [ ['saleCostRate','卖出比例费用','%'], ['saleFixedCostsYen','卖出固定费用','円'] ]],
  ['未来情景假设', [
    ['annualHousePriceGrowth','房价年变化','%'], ['annualAlternativeReturn','替代投资年收益','%'],
    ['annualRentGrowth','租金年变化','%'], ['annualOwnershipCostGrowth','持有成本年变化','%'],
    ['holdingPeriodMonths','计划持有期','个月'], ['simulationHorizonMonths','模拟终点','个月'],
  ]],
];
export const fields = groups.flatMap(([,items]) => items);
export function parseForm(values) {
  const numbers = {};
  for (const [key,label] of fields) {
    const raw = values[key];
    if (typeof raw !== 'string' || !raw.trim()) return {ok:false,error:{field:key,message:`请填写${label}；确认无支出时填 0。`}};
    const n = Number(raw);
    if (!Number.isFinite(n)) return {ok:false,error:{field:key,message:`${label}需要填写有效数字。`}};
    numbers[key] = n;
  }
  const n = numbers;
  const input = {
    purchasePriceYen:n.purchasePriceYen, downPaymentYen:n.downPaymentYen,
    initialLiquidAssetsYen:n.initialLiquidAssetsYen, rentalInitialCostsYen:n.rentalInitialCostsYen,
    annualMortgageRate:n.annualMortgageRate/100, mortgageTermMonths:n.mortgageTermMonths,
    comparableRentMonthlyYen:n.comparableRentMonthlyYen,
    managementFeeMonthlyYen:n.managementFeeMonthlyYen, repairReserveMonthlyYen:n.repairReserveMonthlyYen,
    propertyTaxMonthlyYen:n.annualPropertyTaxYen/12, insuranceMonthlyYen:n.annualInsuranceYen/12,
    maintenanceMonthlyYen:n.maintenanceMonthlyYen,
    annualHousePriceGrowth:n.annualHousePriceGrowth/100, annualAlternativeReturn:n.annualAlternativeReturn/100,
    annualRentGrowth:n.annualRentGrowth/100, annualOwnershipCostGrowth:n.annualOwnershipCostGrowth/100,
    holdingPeriodMonths:n.holdingPeriodMonths,
    purchaseCostRule:{mode:'fixed_amount',amountYen:n.purchaseCostsYen},
    sellingCostRule:{mode:'combined',rate:n.saleCostRate/100,amountYen:n.saleFixedCostsYen},
  };
  const options = {simulationHorizonMonths:n.simulationHorizonMonths,
    checkpointMonths:[...new Set([0,60,120,240,n.holdingPeriodMonths,n.simulationHorizonMonths])].filter(m=>m<=n.simulationHorizonMonths).sort((a,b)=>a-b)};
  return {ok:true,input,options};
}
export const syntheticExample = {
  purchasePriceYen:64000000, downPaymentYen:0, initialLiquidAssetsYen:10000000,
  purchaseCostsYen:2000000, rentalInitialCostsYen:400000, annualMortgageRate:1,
  mortgageTermMonths:420, comparableRentMonthlyYen:200000, managementFeeMonthlyYen:15000,
  repairReserveMonthlyYen:15000, annualPropertyTaxYen:120000, annualInsuranceYen:12000,
  maintenanceMonthlyYen:0, saleCostRate:3, saleFixedCostsYen:100000,
  annualHousePriceGrowth:0, annualAlternativeReturn:3, annualRentGrowth:0,
  annualOwnershipCostGrowth:0, holdingPeriodMonths:120, simulationHorizonMonths:480,
};
