import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fields } from '../dist/core/engine.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
test('real-case SDK runner preserves public-only gaps and completes a separate synthetic case',()=>{
  const folder=mkdtempSync(join(tmpdir(),'bvr real case '));
  const synthetic=JSON.parse(readFileSync(join(root,'fixtures/legacy-colab.json'),'utf8'));
  const observations=JSON.parse(readFileSync(join(root,'evals/real-listing/mcp-live-observations.json'),'utf8'));
  const draft=structuredClone(synthetic);
  for(const path of fields){const [,group,key]=path.split('/');draft[group][key]=null;}
  draft.sources=observations.sources;
  draft.evidence=observations.facts.map(({field,value,sourceId,quote})=>({field,value,sourceId,category:'FACT',note:quote}));
  delete draft.resolutions;
  for(const {field,value} of observations.facts){const [,group,key]=field.split('/');draft[group][key]=value;}
  for(const [name,input] of [['public-only',draft],['synthetic',synthetic]]){
    const inputPath=join(folder,name+'.json'),out=join(folder,name);
    writeFileSync(inputPath,JSON.stringify(input));
    execFileSync(process.execPath,[join(root,'evals/mcp-real-case.mjs'),inputPath,root,out],{stdio:'pipe'});
    const summary=JSON.parse(readFileSync(join(out,'summary.json'),'utf8'));
    const calls=JSON.parse(readFileSync(join(out,'mcp-calls.json'),'utf8'));
    assert.equal(summary.actualMcpCalls,true);
    if(name==='public-only'){
      assert.equal(summary.status,'AWAITING_INPUT');
      assert.equal(summary.validation.schemaValid,true);
      assert.equal(summary.freezeBlocked,true);
      assert.equal(summary.financialResultProduced,false);
      assert.ok(summary.validation.missingCriticalFields.includes('/rent/comparableRentMonthlyYen'));
      assert.ok(summary.validation.missingCriticalFields.includes('/ownershipCosts/annualPropertyTaxYen'));
      assert.deepEqual(calls.map(x=>x.name),['bvr_version','bvr_validate','bvr_freeze']);
      assert.deepEqual(calls[1].arguments.propertyCase,draft);
      assert.equal(existsSync(join(out,'result.json')),false);
    }else{
      assert.equal(summary.status,'ANALYZED');
      assert.ok(summary.inputHash);
      assert.ok(summary.decision);
      assert.ok(summary.scenarios.length>0);
      assert.deepEqual(calls.map(x=>x.name),['bvr_version','bvr_validate','bvr_freeze','bvr_analyze','bvr_scenario']);
    }
  }
});
