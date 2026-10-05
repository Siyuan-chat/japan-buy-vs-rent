import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {runSimulation,buildMonthlySimulationPath,calculateMortgagePayment,buildAmortizationSchedule,effectiveAnnualToMonthlyRate,calculatePropertyValueAtMonth,growMonthlyAmount,calculateDifferentialContributions,advancePortfolio,calculateLiquidation,calculateTransactionCost,analyzeBreakEven,findFirstBreakEvenMonth} from '../dist/core/index.js';
import {freeze,resolveEngineInput,simulate} from '../dist/core/engine.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const input=()=>resolveEngineInput(freeze(read('fixtures/legacy-colab.json')));
const near=(a,b,t=0.01)=>assert.ok(Math.abs(a-b)<=t,`${a} != ${b}`);

test('mortgage math and amortization conserve principal including final settlement',()=>{
 near(calculateMortgagePayment(64e6,.01,420),180662.8473);
 assert.equal(calculateMortgagePayment(12e6,0,120),100000);
 for(const rate of [0,1e-12,.01,1]) {
 const rows=buildAmortizationSchedule(12e6,rate,120);
 near(rows.reduce((a,r)=>a+r.principalYen,0),12e6);assert.equal(rows.at(-1).closingBalanceYen,0);
 }
 assert.deepEqual(buildAmortizationSchedule(0,0,120),[]);
 for(const args of [[0,0,0],[-1,0,120],[100,NaN,120],[100,0,1.2]]) assert.throws(()=>calculateMortgagePayment(...args));
});
test('annual effective growth, rent timing and contribution symmetry',()=>{
 near((1+effectiveAnnualToMonthlyRate(.12))**12,1.12,1e-12);
 for(const m of [0,1,120,1200]) assert.equal(calculatePropertyValueAtMonth(1e8,0,m),1e8);
 assert.equal(growMonthlyAmount(100,.12,1),100);
 near(growMonthlyAmount(100,.12,13),112,1e-10);
 assert.deepEqual(calculateDifferentialContributions(250000,300000),{differenceBuyMinusRentYen:-50000,buyerContributionYen:50000,renterContributionYen:0});
 assert.equal(calculateDifferentialContributions(300000,250000).renterContributionYen,50000);
 assert.equal(advancePortfolio(100,.1,50).closingBalanceYen,160);
});
test('fixed, percentage, combined costs and negative liquidation equity',()=>{
 assert.equal(calculateTransactionCost({mode:'fixed_amount',amountYen:10},100),10);
 assert.equal(calculateTransactionCost({mode:'percentage',rate:.1},100),10);
 assert.equal(calculateTransactionCost({mode:'combined',rate:.1,amountYen:5},100),15);
 assert.equal(calculateLiquidation(100,120,{mode:'percentage',rate:.1}).liquidationEquityYen,-30);
});
test('break-even handles already ahead, no crossing, transient and sustained paths',()=>{
 const path=values=>values.map((v,month)=>({month,buyMinusRentYen:v}));
 assert.deepEqual(analyzeBreakEven(path([-2,1,-1,2,3])),{alreadyAheadAtMonthZero:false,firstCrossingMonth:1,sustainedCrossingMonth:3,transitions:3});
 assert.equal(findFirstBreakEvenMonth(path([0,1])),0);
 assert.equal(findFirstBreakEvenMonth(path([-1,-2])),null);
 assert.equal(analyzeBreakEven(path([-1,1,-1])).sustainedCrossingMonth,null);
 assert.throws(()=>analyzeBreakEven([]));
});
test('pure entry is deterministic, immutable, and derives summaries from one path',()=>{
 const i=input(),before=JSON.stringify(i),options={simulationHorizonMonths:480,checkpointMonths:[0,120,480,120]};
 const r=runSimulation(i,options);assert.deepEqual(r,runSimulation(i,options));assert.equal(JSON.stringify(i),before);
 assert.deepEqual(r.decision,r.timeSeries[120]);assert.equal(r.checkpoints.length,3);
 const compact=runSimulation(i,{...options,includeMonthlyTimeSeries:false,calculateBreakEven:false});
 assert.deepEqual(compact.decision,r.decision);assert.deepEqual(compact.timeSeries,[]);assert.equal(compact.breakEven,null);
 assert.equal(r.timeSeries[421].mortgagePaymentYen,0);
 for(let m=1;m<r.timeSeries.length;m++) {
 const a=r.timeSeries[m-1],b=r.timeSeries[m];
 near(b.buyPortfolioYen,a.buyPortfolioYen*(1+effectiveAnnualToMonthlyRate(i.annualAlternativeReturn))+Math.max(b.rentHousingOutflowYen-b.buyHousingOutflowYen,0));
 }
});
test('core rejects invalid resolved values and simulation options',()=>{
 for(const [key,value] of [['purchasePriceYen',NaN],['annualAlternativeReturn',-1],['downPaymentYen',1e9],['holdingPeriodMonths',0],['insuranceMonthlyYen',-1],['initialLiquidAssetsYen',0]]) assert.throws(()=>runSimulation({...input(),[key]:value}));
 for(const options of [{simulationHorizonMonths:60,checkpointMonths:[]},{simulationHorizonMonths:120,checkpointMonths:[121]},{simulationHorizonMonths:120,checkpointMonths:null}]) assert.throws(()=>runSimulation(input(),options));
 assert.throws(()=>buildMonthlySimulationPath(input(),1201));
});
test('all six legacy paths match frozen pre-refactor snapshots within one hundredth yen',()=>{
 const snapshots=read('fixtures/core-regression-snapshots.json');
 for(const [file,expected] of Object.entries(snapshots)) {
 const r=simulate(freeze(read('fixtures/'+file)),{horizon:480,checkpoints:expected.checkpoints.map(r=>r.month)});
 assert.equal(r.leader,expected.leader);assert.deepEqual(r.breakEven,expected.breakEven);
 for(let j=0;j<r.checkpoints.length;j++) for(const [key,value] of Object.entries(expected.checkpoints[j])) near(r.checkpoints[j][key],value);
 }
});
test('browser export dependency graph contains no Node, network, filesystem or clock calls',()=>{
 for(const file of readdirSync(new URL('../dist/core/',import.meta.url)).filter(f=>f.endsWith('.js'))) {
 const source=readFileSync(new URL('../dist/core/'+file,import.meta.url),'utf8');
 assert.doesNotMatch(source,/node:|readFile|writeFile|fetch\s*\(|Date\.now|Math\.random|localStorage/);
 }
});
