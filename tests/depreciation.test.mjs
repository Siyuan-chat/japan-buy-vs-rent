import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {freeze,simulate,validate,scenarios} from '../dist/core/engine.mjs';
function draft(){const c=JSON.parse(readFileSync(new URL('../fixtures/legacy-colab.json',import.meta.url),'utf8'));c.property.purchasePriceYen=64000000;c.assumptions.annualPropertyGrowthRate=0;c.assumptions.depreciationLandShareRate=0.6;c.assumptions.depreciationRemainingMonths=240;c.evidence.push({field:'/assumptions/depreciationLandShareRate',value:0.6,category:'ASSUMPTION',note:'Explicit allocation'},{field:'/assumptions/depreciationRemainingMonths',value:240,category:'ASSUMPTION',note:'Explicit remaining life'});return c;}
const near=(a,b)=>assert.ok(Math.abs(a-b)<0.01,`${a} != ${b}`);
test('linear building depreciation preserves land, month zero and settlement identities',()=>{
 const c=draft(),f=freeze(c),r=simulate(f,{horizon:480,checkpoints:[0,120,240,480]});
 // Independently hand-derived: 38.4m land plus 25.6m current building, 20 remaining years.
 near(r.timeSeries[0].propertyValueYen,64000000);near(r.timeSeries[120].propertyValueYen,51200000);near(r.timeSeries[240].propertyValueYen,38400000);near(r.timeSeries[480].propertyValueYen,38400000);
 for(const row of r.timeSeries){assert.ok(row.propertyValueYen>=38400000);near(row.saleProceedsYen,row.propertyValueYen-row.sellingCostsYen-row.mortgageBalanceYen);near(row.buyMinusRentYen,row.buyPortfolioYen+row.saleProceedsYen-row.rentPortfolioYen);}
 const legacy=structuredClone(c);delete legacy.assumptions.depreciationLandShareRate;delete legacy.assumptions.depreciationRemainingMonths;legacy.evidence=legacy.evidence.filter(x=>!x.field.includes('depreciation'));
 const base=simulate(freeze(legacy),{horizon:480});for(const m of [1,120,240,480]){near(r.timeSeries[m].mortgageBalanceYen,base.timeSeries[m].mortgageBalanceYen);near(r.timeSeries[m].buyPortfolioYen,base.timeSeries[m].buyPortfolioYen);near(r.timeSeries[m].rentPortfolioYen,base.timeSeries[m].rentPortfolioYen);}
 near(base.timeSeries[120].buyMinusRentYen-r.timeSeries[120].buyMinusRentYen,12800000*(1-c.transaction.saleCostRate));
 assert.ok(scenarios(f).scenarios.every(x=>x.patches.every(p=>p.path!=='/assumptions/annualPropertyGrowthRate')));
});
test('depreciation requires both parameters and evidence, rejects price trend and invalid bounds',()=>{
 for(const [key,value] of [['depreciationLandShareRate',1.1],['depreciationRemainingMonths',0],['depreciationRemainingMonths',12.5],['annualPropertyGrowthRate',0.01]]){const c=draft();c.assumptions[key]=value;assert.equal(validate(c).analysisReady,false);assert.throws(()=>freeze(c));}
 const missing=draft();delete missing.assumptions.depreciationRemainingMonths;assert.ok(validate(missing).missingCriticalFields.includes('/assumptions/depreciationRemainingMonths'));
 const source=draft();source.evidence=source.evidence.filter(e=>!e.field.includes('depreciation'));assert.equal(validate(source).missingEvidenceFields.length,2);
});
