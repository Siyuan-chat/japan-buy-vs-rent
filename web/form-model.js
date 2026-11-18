export const groups = [
  ['物件と資金', [
    ['purchasePriceYen','購入価格','円'], ['downPaymentYen','頭金','円'],
    ['initialLiquidAssetsYen','双方の初期投資可能資産','円',true],
    ['purchaseCostsYen','購入時の諸費用','円'], ['rentalInitialCostsYen','賃貸の初期費用（返還なし）','円'],
  ]],
  ['ローンと住居費', [
    ['annualMortgageRate','住宅ローン金利（年率）','%'], ['mortgageTermMonths','返済期間','か月'],
    ['comparableRentMonthlyYen','毎月の賃貸総額（必須費用を含む）','円 / 月',true],
    ['managementFeeMonthlyYen','購入物件の管理費','円 / 月'], ['repairReserveMonthlyYen','修繕積立金','円 / 月'],
    ['annualPropertyTaxYen','固定資産税等','円 / 年'], ['annualInsuranceYen','保険料','円 / 年'],
    ['maintenanceMonthlyYen','その他の維持費','円 / 月',true],
  ]],
  ['売却費用', [ ['saleCostRate','売却費用の料率','%'], ['saleFixedCostsYen','売却時の固定費用','円'] ]],
  ['将来シナリオの前提', [
    ['annualHousePriceGrowth','物件価格の年間変動率','%'], ['annualAlternativeReturn','代替投資の年間収益率','%'],
    ['annualRentGrowth','賃貸総額の年間変動率','%'], ['annualOwnershipCostGrowth','維持費の年間変動率','%'],
    ['holdingPeriodMonths','予定保有期間','か月'], ['simulationHorizonMonths','シミュレーション期間','か月'],
  ]],
];
export const fields = groups.flatMap(([,items]) => items);
export function parseForm(values) {
  const numbers = {};
  for (const [key,label] of fields) {
    const raw = values[key];
    if (typeof raw !== 'string' || !raw.trim()) return {ok:false,error:{field:key,message:`${label}を入力してください。費用がかからないと確認できた場合は 0 を入力してください。`}};
    const n = Number(raw);
    if (!Number.isFinite(n)) return {ok:false,error:{field:key,message:`${label}に有効な数値を入力してください。`}};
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
