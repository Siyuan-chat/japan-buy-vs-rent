import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runSimulation, tryRunSimulation, validateEngineInput, EngineValidationError } from '../dist/core/index.js';
import { freeze, resolveEngineInput } from '../dist/core/engine.mjs';
const input = () => resolveEngineInput(freeze(JSON.parse(readFileSync(new URL('../fixtures/legacy-colab.json', import.meta.url), 'utf8'))));

test('JSON boundary returns serializable field-level errors without coercing unknown values', () => {
  for (const value of [null, undefined, [], '100']) {
    const r = tryRunSimulation(value);
    assert.equal(r.ok, false);
    assert.equal(r.error.field, 'input');
    assert.equal(r.error.code, 'INVALID_INPUT');
  }
  for (const value of [null, undefined, '', '64000000', Infinity, NaN, -1]) {
    const r = tryRunSimulation({...input(), purchasePriceYen: value});
    assert.equal(r.ok, false);
    assert.equal(r.error.field, 'purchasePriceYen');
    assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
  }
});

test('dependent money checks and transaction rules identify the editable field', () => {
  for (const [field, value] of [['downPaymentYen', 1e9], ['initialLiquidAssetsYen', 0], ['sellingCostRule', {mode:'percentage',rate:2}], ['purchaseCostRule', null]]) {
    const r = tryRunSimulation({...input(), [field]: value});
    assert.equal(r.ok, false);
    assert.equal(r.error.field, field);
  }
  assert.throws(() => validateEngineInput(null), EngineValidationError);
  assert.throws(() => runSimulation(null), e => e instanceof EngineValidationError && e.issue.field === 'input');
});

test('invalid options return the appropriate option field and stable code', () => {
  const base = {simulationHorizonMonths: 480, checkpointMonths: [60,120]};
  for (const [field, value] of [['simulationHorizonMonths', 60], ['simulationHorizonMonths', '480'], ['checkpointMonths', [481]], ['checkpointMonths', null], ['includeMonthlyTimeSeries', 'false'], ['calculateBreakEven', 0]]) {
    const r = tryRunSimulation(input(), {...base, [field]: value});
    assert.equal(r.ok, false);
    assert.equal(r.error.field, field);
    assert.equal(r.error.code, 'INVALID_OPTIONS');
  }
  assert.equal(tryRunSimulation(input(), null).error.field, 'options');
});

test('safe and throwing APIs share identical results and preserve incoming data', () => {
  const i = input(), o = {simulationHorizonMonths:480,checkpointMonths:[0,120,480]}, before = JSON.stringify({i,o});
  assert.deepEqual(tryRunSimulation(i,o), {ok:true,value:runSimulation(i,o)});
  assert.deepEqual(tryRunSimulation(i), {ok:true,value:runSimulation(i)});
  assert.equal(JSON.stringify({i,o}), before);
});
