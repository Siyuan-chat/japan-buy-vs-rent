import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validate, freeze, simulate } from '../dist/core/engine.mjs';
const base = () => JSON.parse(readFileSync(new URL('../fixtures/legacy-colab.json',import.meta.url),'utf8'));
const field = '/ownershipCosts/managementFeeMonthlyYen';
function contradicted() {
  const c=base();
  c.sources.push({id:'new-observation',kind:'text',locator:'Evaluation: contradictory fee observation',accessedAt:'2026-11-18'});
  c.evidence.push({field,value:19200,category:'FACT',sourceId:'new-observation',note:'Different observed fee, deliberately no conflict flag.'});
  return c;
}
test('unflagged contradictory observations cannot silently freeze',()=>{
  const c=contradicted(), v=validate(c);
  assert.equal(v.schemaValid,true);assert.equal(v.analysisReady,false);assert.ok(v.conflictingFields.includes(field));
  assert.throws(()=>freeze(c),e=>e.code===3);
});
test('confirmed resolution retains both observations and permits analysis',()=>{
  const c=contradicted();c.ownershipCosts.managementFeeMonthlyYen=19200;
  c.resolutions=[{field,value:19200,reason:'Fictional evaluator confirms new observation is current; old assumption retained.'}];
  assert.equal(validate(c).analysisReady,true);
  assert.equal(c.evidence.filter(e=>e.field===field).length,2);
  assert.equal(simulate(freeze(c)).engineVersion,'0.2.0');
});
test('resolution cannot select an unevidenced value or bypass an unresolved flag',()=>{
  const c=contradicted();c.ownershipCosts.managementFeeMonthlyYen=17000;
  c.resolutions=[{field,value:17000,reason:'Wrong: invented average'}];
  assert.equal(validate(c).schemaValid,false);
  c.ownershipCosts.managementFeeMonthlyYen=19200;c.resolutions[0].value=19200;c.evidence.at(-1).conflict=true;
  assert.equal(validate(c).analysisReady,false);
});
