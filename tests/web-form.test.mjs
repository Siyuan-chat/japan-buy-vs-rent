import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fields,parseForm,readImport,syntheticExample} from '../web/form-model.js';
import {comparePlanning} from '../src/node/web-comparison.mjs';
import {prepareCase} from '../dist/core/completion.mjs';
import {freeze,simulate,scenarios} from '../dist/core/engine.mjs';
const values=()=>Object.fromEntries(Object.entries(syntheticExample).map(([k,v])=>[k,String(v)]));
test('web needs price and area only; blank optional values remain missing and share MCP completion',()=>{
 const parsed=parseForm({purchasePriceYen:'9480',exclusiveAreaSqm:'65.77'});
 assert.equal(parsed.ok,true);assert.equal(parsed.request.propertyCase.financing,undefined);
 const web=comparePlanning(parsed.request),p=prepareCase(parsed.request.propertyCase),f=freeze(p.propertyCase);
 assert.equal(web.preparation.validation.analysisReady,true);
 assert.deepEqual(web.frozenCase,f);assert.deepEqual(web.result,simulate(f,web.options));
 assert.deepEqual(web.sensitivity,scenarios(f,p.scenarioDefinition.scenarios,web.options));
 assert.equal(web.preparation.hypotheticalAssets,true);
 assert.equal(web.preparation.propertyCase.assumptions.depreciationLandShareRate,.6);
 assert.ok(web.sensitivity.scenarios.every(s=>s.patches.every(p=>p.path!=='/assumptions/annualPropertyGrowthRate')));
 for(const key of ['purchasePriceYen','exclusiveAreaSqm']){const v={purchasePriceYen:'9480',exclusiveAreaSqm:'65.77'};v[key]=' ';assert.equal(parseForm(v).error.field,key);}
});
test('web converts yen, percentages and years, preserves explicit zero and rejects invalid inputs',()=>{
 const v=values();v.downPaymentYen='0';v.annualMortgageRate='1.6';
 const p=parseForm(v).request.propertyCase;assert.equal(p.property.purchasePriceYen,64000000);assert.equal(p.financing.downPaymentYen,0);assert.equal(p.financing.annualInterestRate,.016);assert.equal(p.financing.termMonths,420);assert.equal(p.decision.holdingPeriodMonths,120);
 assert.equal(fields.some(x=>x[0]==='annualHousePriceGrowth'),false);
 assert.equal(parseForm({...v,mortgageTermYears:'0.01'}).error.field,'mortgageTermYears');
 assert.throws(()=>comparePlanning(parseForm({...v,annualPropertyTaxYen:'-1'}).request),/Invalid draft/);
 assert.throws(()=>comparePlanning(parseForm({...v,initialLiquidAssetsYen:'1'}).request),e=>e.code===3&&e.detail.errors.some(x=>x.includes('insufficient upfront assets')));
});
test('web import retains public evidence and records explicit edits without silently discarding alternatives',()=>{
 const observations=JSON.parse(readFileSync(new URL('../evals/real-listing/mcp-live-observations.json',import.meta.url)));
 const base={property:{purchasePriceYen:94800000,exclusiveAreaSqm:65.77},sources:observations.sources,evidence:[{field:'/property/purchasePriceYen',value:94800000,category:'FACT',sourceId:observations.sources[0].id,note:'Observed public listing'}]};
 const before=structuredClone(base),parsed=parseForm({purchasePriceYen:'9000'},base);
 assert.deepEqual(base,before);assert.equal(parsed.request.propertyCase.property.purchasePriceYen,90000000);
 assert.equal(parsed.request.propertyCase.evidence.filter(e=>e.field==='/property/purchasePriceYen').length,2);
 assert.equal(comparePlanning(parsed.request).preparation.validation.analysisReady,true);
 const exported={request:parsed.request,frozenCase:comparePlanning(parsed.request).frozenCase};
 assert.deepEqual(readImport(exported),parsed.request);
 for(const value of [null,[],{}, {property:{},sources:'invalid'}])assert.throws(()=>readImport(value));
});
