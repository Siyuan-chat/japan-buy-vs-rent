import { runSimulation } from '../../dist/core/index.js';
import { mkdirSync, writeFileSync, readFileSync, mkdtempSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const arg=process.argv.indexOf('--python');
const python=arg<0?'python3':process.argv[arg+1];
const folder=resolve(root,'artifacts/financial-audit-20261118');mkdirSync(folder,{recursive:true});
const out=mkdtempSync(resolve(folder,'run-'));
const base={purchasePriceYen:64000000,downPaymentYen:12000000,annualMortgageRate:.015,mortgageTermMonths:420,initialLiquidAssetsYen:30000000,rentalInitialCostsYen:600000,annualHousePriceGrowth:0,annualAlternativeReturn:.03,annualRentGrowth:.01,annualOwnershipCostGrowth:.01,comparableRentMonthlyYen:220000,managementFeeMonthlyYen:15000,repairReserveMonthlyYen:13000,maintenanceMonthlyYen:1000,propertyTaxMonthlyYen:12000,insuranceMonthlyYen:1000,holdingPeriodMonths:120,purchaseCostRule:{mode:'fixed_amount',amountYen:3000000},sellingCostRule:{mode:'combined',rate:.033,amountYen:100000}};
const specs=[
  ['depreciation-current-rc',{propertyDepreciation:{landShareRate:.6,remainingMonths:336}}],
  ['depreciation-land-only',{propertyDepreciation:{landShareRate:1,remainingMonths:120}}],
  ['depreciation-building-only',{propertyDepreciation:{landShareRate:0,remainingMonths:60}}],
  ['depreciation-one-month',{propertyDepreciation:{landShareRate:.4,remainingMonths:1}}],
  ['cash-rent-savings',{downPaymentYen:64000000,initialLiquidAssetsYen:100000000,annualAlternativeReturn:0}],
  ['cash-opportunity-cost',{downPaymentYen:64000000,initialLiquidAssetsYen:100000000,annualAlternativeReturn:.10}],
  ['zero-mortgage-rate',{annualMortgageRate:0}],
  ['tiny-mortgage-rate',{annualMortgageRate:1e-12}],
  ['payoff-contribution-reversal',{mortgageTermMonths:12}],
  ['negative-return',{annualAlternativeReturn:-.15}],
  ['negative-equity',{downPaymentYen:0,annualHousePriceGrowth:-.08,sellingCostRule:{mode:'combined',rate:.1,amountYen:10000000}}],
  ['already-ahead',{rentalInitialCostsYen:12000000,purchaseCostRule:{mode:'fixed_amount',amountYen:0},sellingCostRule:{mode:'fixed_amount',amountYen:0}}],
  ['sale-cost-100-percent',{sellingCostRule:{mode:'percentage',rate:1}}],
  ['zero-rent',{comparableRentMonthlyYen:0}],
  ['one-month-loan',{mortgageTermMonths:1}],
  ['maximum-loan-term',{mortgageTermMonths:1200,holdingPeriodMonths:480}],
];
let seed=424242;
const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
for(let k=0;k<36;k++) {
  const price=20000000+Math.floor(rnd()*180000000),down=Math.floor(price*rnd()*.8);
  specs.push(['seeded-'+k,{purchasePriceYen:price,downPaymentYen:down,annualMortgageRate:rnd()*.08,mortgageTermMonths:[12,60,180,420,600][k%5],initialLiquidAssetsYen:price+10000000,rentalInitialCostsYen:Math.floor(rnd()*2000000),annualHousePriceGrowth:(rnd()-.5)*.12,annualAlternativeReturn:(rnd()-.3)*.15,annualRentGrowth:(rnd()-.5)*.06,annualOwnershipCostGrowth:rnd()*.05,comparableRentMonthlyYen:Math.floor(50000+rnd()*450000),holdingPeriodMonths:[12,60,120,240,480][k%5],purchaseCostRule:{mode:'combined',amountYen:Math.floor(rnd()*1000000),rate:rnd()*.07},sellingCostRule:{mode:'combined',rate:rnd()*.05,amountYen:Math.floor(rnd()*1000000)}}]);
}
const cases=specs.map(([name,patch])=>{const input={...structuredClone(base),...patch};const result=runSimulation(input,{simulationHorizonMonths:Math.max(480,input.holdingPeriodMonths),checkpointMonths:[0,input.holdingPeriodMonths]});return {name,input,result};});
const dataset=resolve(out,'production-paths.json');writeFileSync(dataset,JSON.stringify({cases})+'\n');
const resultPath=resolve(out,'reference-result.json');
const check=spawnSync(python,[resolve(root,'evals/financial-review/reference.py'),dataset,resultPath],{encoding:'utf8'});
writeFileSync(resolve(out,'python-receipt.json'),JSON.stringify({executable:python,exitCode:check.status,stdout:check.stdout,stderr:check.stderr,error:check.error?.message},null,2)+'\n');
if(check.status!==0) {console.error(check.stderr||check.stdout||check.error);console.error('Evidence: '+out);process.exit(check.status??1);}
const result=JSON.parse(readFileSync(resultPath,'utf8'));console.log(JSON.stringify({status:result.status,cases:cases.length,comparisons:result.comparisons,maxAbsoluteErrorYen:result.maxAbsoluteErrorYen,path:out}));
