import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareCase} from '../dist/core/completion.mjs';
import {freeze,simulate,scenarios,fields} from '../dist/core/engine.mjs';
const fixture=()=>JSON.parse(readFileSync(new URL('../fixtures/legacy-colab.json',import.meta.url),'utf8'));
function minimal(){const c=fixture();for(const path of fields){const [,group,key]=path.split('/');c[group][key]=null;}c.property.purchasePriceYen=94800000;c.property.exclusiveAreaSqm=65.77;c.sources=[{id:'public',kind:'text',locator:'public test observation',accessedAt:'2026-11-18'}];c.evidence=[{field:'/property/purchasePriceYen',value:94800000,category:'FACT',sourceId:'public',note:'Public fixture price'}];delete c.resolutions;return c;}
const comparable={monthlyRentYen:280000,mandatoryMonthlyFeesYen:null,areaSqm:71.21,active:true,layout:'3LDK',leaseTermMonths:36,source:{id:'rent',kind:'url',locator:'https://suumo.jp/chintai/bc_100529400289/',accessedAt:'2026-11-18'}};

test('minimal public case completes without a personal questionnaire and runs with cost/market ranges',()=>{
  const c=minimal(),before=structuredClone(c),p=prepareCase(c,[comparable]);
  assert.deepEqual(c,before);
  assert.equal(p.validation.analysisReady,true);
  assert.equal(p.affordabilityAssessed,false);
  assert.equal(p.hypotheticalAssets,true);
  assert.equal(prepareCase(p.propertyCase,[comparable]).hypotheticalAssets,true);
  assert.ok(p.warnings.some(x=>x.includes('36 months')));
  assert.ok(p.filled.every(x=>x.category!=='FACT'&&x.category!=='USER INPUT'));
  const frozen=freeze(p.propertyCase),result=simulate(frozen),stress=scenarios(frozen,p.scenarioDefinition.scenarios);
  assert.ok(Number.isFinite(result.decision.buyMinusRentYen));
  assert.equal(stress.scenarios.length,15);
  assert.ok(stress.scenarios.every(x=>x.patches.every(p=>p.path!=='/assumptions/annualPropertyGrowthRate')));
  assert.ok(stress.scenarios.some(x=>x.name==='comparable-rent-high'));
  const richer=structuredClone(p.propertyCase);richer.assumptions.initialLiquidAssetsYen+=10000000;richer.evidence=richer.evidence.filter(e=>e.field!=='/assumptions/initialLiquidAssetsYen');richer.evidence.push({field:'/assumptions/initialLiquidAssetsYen',value:richer.assumptions.initialLiquidAssetsYen,category:'ASSUMPTION',note:'Common extra capital invariance test'});
  assert.ok(Math.abs(simulate(freeze(richer)).decision.buyMinusRentYen-result.decision.buyMinusRentYen)<0.01);
});
test('completion preserves known terms, zero exclusions and real liquidity failure',()=>{
  const c=fixture(),p=prepareCase(c,[comparable]);for(const path of fields){const [,group,key]=path.split('/');assert.equal(p.propertyCase[group][key],c[group][key]);}assert.ok(p.filled.every(x=>x.field.startsWith('/assumptions/depreciation')));
  const short=minimal();short.assumptions.initialLiquidAssetsYen=1;short.evidence.push({field:'/assumptions/initialLiquidAssetsYen',value:1,category:'USER INPUT',note:'Known insufficient assets'});
  const prepared=prepareCase(short,[comparable]);assert.equal(prepared.propertyCase.assumptions.initialLiquidAssetsYen,1);assert.equal(prepared.hypotheticalAssets,false);assert.equal(prepared.validation.analysisReady,false);assert.ok(prepared.validation.errors.some(x=>x.includes('insufficient')));assert.ok(prepared.skippedScenarios.length>0);
});
test('ended comparables are excluded, fallback is a scenario and conflicts cannot be filled away',()=>{
  const c=minimal(),p=prepareCase(c,[{...comparable,active:false}]);assert.equal(p.validation.analysisReady,true);assert.ok(p.filled.find(x=>x.field==='/rent/comparableRentMonthlyYen').method.includes('NOT researched market rent'));
  const conflict=minimal();conflict.evidence.push({field:'/rent/comparableRentMonthlyYen',value:200000,category:'ASSUMPTION',note:'First alternative'},{field:'/rent/comparableRentMonthlyYen',value:300000,category:'ASSUMPTION',note:'Other unresolved alternative'});
  const blocked=prepareCase(conflict,[comparable]);assert.equal(blocked.propertyCase.rent.comparableRentMonthlyYen,null);assert.equal(blocked.validation.analysisReady,false);assert.ok(blocked.validation.conflictingFields.includes('/rent/comparableRentMonthlyYen'));
  assert.throws(()=>prepareCase({financing:{termMonths:'35'}}),/Invalid draft/);
});
