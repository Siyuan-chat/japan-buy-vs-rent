import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fields,parseForm,syntheticExample} from '../web/form-model.js';
import {tryRunSimulation} from '../dist/core/index.js';
import {freeze,resolveEngineInput,simulate} from '../dist/core/engine.mjs';
const values=()=>Object.fromEntries(Object.entries(syntheticExample).map(([k,v])=>[k,String(v)]));
test('web input units reproduce the authoritative legacy fixture exactly',()=>{
 const parsed=parseForm(values());assert.equal(parsed.ok,true);
 const frozen=freeze(JSON.parse(readFileSync(new URL('../fixtures/legacy-colab.json',import.meta.url),'utf8')));
 assert.deepEqual(parsed.input,resolveEngineInput(frozen));
 const web=tryRunSimulation(parsed.input,parsed.options);assert.equal(web.ok,true);
 const cli=simulate(frozen,{horizon:480,checkpoints:parsed.options.checkpointMonths});
 assert.deepEqual(web.value.timeSeries,cli.timeSeries);assert.deepEqual(web.value.decision,cli.decision);
});
test('empty web fields remain missing instead of turning into zero',()=>{
 for(const [key]of fields){for(const raw of ['', ' ', undefined]){const v=values();v[key]=raw;assert.equal(parseForm(v).error.field,key);}}
 const v=values();v.downPaymentYen='0';assert.equal(parseForm(v).ok,true);
});
test('web rate/annual cost parsing and decimal months preserve engine validation',()=>{
 const v=values();v.annualMortgageRate='1.25';v.annualPropertyTaxYen='240000';
 const p=parseForm(v);assert.equal(p.input.annualMortgageRate,.0125);assert.equal(p.input.propertyTaxMonthlyYen,20000);
 v.holdingPeriodMonths='120.5';const q=parseForm(v);assert.equal(tryRunSimulation(q.input,q.options).error.field,'holdingPeriodMonths');
 v.holdingPeriodMonths='120';v.simulationHorizonMonths='60';const r=parseForm(v);assert.equal(tryRunSimulation(r.input,r.options).error.field,'simulationHorizonMonths');
});
