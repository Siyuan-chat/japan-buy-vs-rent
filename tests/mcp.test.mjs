import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, cpSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { freeze, simulate, scenarios } from '../dist/core/engine.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const fixture=()=>JSON.parse(readFileSync(new URL('../fixtures/legacy-colab.json',import.meta.url),'utf8'));
async function connected(t,entry=join(root,'dist/mcp/server.mjs'),cwd=tmpdir()) {
  const client=new Client({name:'bvr-integration-test',version:'1.0.0'});
  const transport=new StdioClientTransport({command:process.execPath,args:[entry],cwd,stderr:'pipe'});
  let stderr='';transport.stderr.on('data',chunk=>stderr+=chunk);
  await client.connect(transport);
  t.after(async()=>{await client.close();assert.equal(stderr,'');});
  return client;
}
const call=(c,name,args={})=>c.callTool({name,arguments:args});
const value=r=>{assert.ok(!r.isError,JSON.stringify(r));assert.deepEqual(JSON.parse(r.content[0].text),r.structuredContent);return r.structuredContent;};
test('MCP handshake, tool discovery, annotations and schema/reference resources',async t=>{
  const c=await connected(t);
  assert.equal(c.getServerVersion().name,'japan-buy-vs-rent');
  const list=await c.listTools();assert.deepEqual(list.tools.map(t=>t.name),['bvr_version','bvr_analyze_url','bvr_prepare','bvr_validate','bvr_freeze','bvr_analyze','bvr_scenario']);
  for(const tool of list.tools){assert.equal(tool.annotations.readOnlyHint,true);assert.equal(tool.annotations.openWorldHint,tool.name==='bvr_analyze_url');assert.equal(tool.annotations.idempotentHint,tool.name!=='bvr_analyze_url');assert.equal(tool.inputSchema.additionalProperties,false);}
  assert.equal(value(await call(c,'bvr_version')).engineVersion,'0.2.0');
  const resources=await c.listResources();assert.equal(resources.resources.length,15);
  const schema=await c.readResource({uri:'bvr://schemas/property-case'});assert.deepEqual(JSON.parse(schema.contents[0].text),JSON.parse(readFileSync(join(root,'schemas/property-case.schema.json'),'utf8')));
  assert.ok((await c.readResource({uri:'bvr://reference/financial-model'})).contents[0].text.includes('Month 0'));
});
test('MCP validate -> freeze -> analyze -> scenarios equals the existing engine exactly',async t=>{
  const c=await connected(t),draft=fixture();
  assert.equal(value(await call(c,'bvr_validate',{propertyCase:draft})).analysisReady,true);
  const frozen=value(await call(c,'bvr_freeze',{propertyCase:draft})).frozenCase;assert.deepEqual(frozen,freeze(draft));
  const args={frozenCase:frozen,horizonMonths:360,checkpointMonths:[60,120,240]};
  const direct=simulate(frozen,{horizon:360,checkpoints:[60,120,240]});
  assert.deepEqual(value(await call(c,'bvr_analyze',{...args,includeMonthlyTimeSeries:true})),direct);
  assert.deepEqual(value(await call(c,'bvr_analyze',args)),{...direct,timeSeries:[]});
  assert.deepEqual(value(await call(c,'bvr_scenario',{...args,preset:'core-sensitivity-v1'})),scenarios(frozen,undefined,{horizon:360,checkpoints:[60,120,240]}));
  const definition={scenarios:[{name:'flat-price',patches:[{path:'/assumptions/annualPropertyGrowthRate',value:0}]}]};
  assert.deepEqual(value(await call(c,'bvr_scenario',{...args,definition})),scenarios(frozen,definition.scenarios,{horizon:360,checkpoints:[60,120,240]}));
});

test('MCP URL tool has a minimal public contract and keeps expected source failures structured',async t=>{
  const c=await connected(t);
  assert.equal((await call(c,'bvr_analyze_url',{url:'https://example.com/unsupported'})).structuredContent.error.code,'UNSUPPORTED_LISTING');
  assert.equal((await call(c,'bvr_analyze_url',{url:'http://127.0.0.1/private'})).structuredContent.error.code,'UNSUPPORTED_LISTING');
  assert.equal((await call(c,'bvr_analyze_url',{url:'not-a-url'})).structuredContent.error.code,'INVALID_LISTING_URL');
  for(const args of [{},{url:'https://example.com/',filePath:'private.json'},{url:'https://example.com/',financing:{annualInterestRate:'1.6'}},{url:'https://example.com/',holdingPeriodMonths:0}])assert.equal((await call(c,'bvr_analyze_url',args)).structuredContent.error.code,'INVALID_ARGUMENTS');
  const schema=JSON.parse((await c.readResource({uri:'bvr://schemas/url-analysis-request'})).contents[0].text);
  assert.deepEqual(schema.required,['url']);
  assert.ok((await c.readResource({uri:'bvr://reference/url-workflow'})).contents[0].text.includes('Personal financial terms'));
  assert.equal(value(await call(c,'bvr_version')).engineVersion,'0.2.0');
});

test('MCP prepare turns a minimal draft into an evidenced planning comparison and rejects malformed comparables',async t=>{
  const c=await connected(t),source={id:'test-price',kind:'text',locator:'Synthetic protocol test',accessedAt:'2026-11-18'};
  const draft={property:{purchasePriceYen:50000000,exclusiveAreaSqm:70},sources:[source],evidence:[{field:'/property/purchasePriceYen',value:50000000,category:'FACT',sourceId:source.id,note:'Synthetic price'}]};
  const p=value(await call(c,'bvr_prepare',{propertyCase:draft}));
  assert.equal(p.validation.analysisReady,true);assert.equal(p.hypotheticalAssets,true);
  const f=value(await call(c,'bvr_freeze',{propertyCase:p.propertyCase})).frozenCase;
  assert.ok(value(await call(c,'bvr_analyze',{frozenCase:f})).decision);
  assert.ok(value(await call(c,'bvr_scenario',{frozenCase:f,definition:p.scenarioDefinition})).scenarios.length>0);
  assert.equal((await call(c,'bvr_prepare',{propertyCase:draft,rentComparables:[{monthlyRentYen:'300000'}]})).structuredContent.error.code,'INVALID_ARGUMENTS');
  assert.equal((await c.readResource({uri:'bvr://reference/completion-policy'})).contents[0].text,readFileSync(join(root,'references/completion-policy.md'),'utf8'));
});
test('MCP keeps incomplete/conflicting drafts unfrozen and reports structured errors without closing',async t=>{
  const c=await connected(t);
  assert.equal(value(await call(c,'bvr_validate',{propertyCase:{}})).analysisReady,false);
  assert.equal((await call(c,'bvr_freeze',{propertyCase:{}})).structuredContent.error.code,'CASE_NOT_READY');
  const conflict=fixture();conflict.evidence.push({field:'/ownershipCosts/managementFeeMonthlyYen',value:19200,category:'ASSUMPTION',note:'Unresolved conflicting observation'});
  assert.ok(value(await call(c,'bvr_validate',{propertyCase:conflict})).conflictingFields.includes('/ownershipCosts/managementFeeMonthlyYen'));
  assert.equal((await call(c,'bvr_freeze',{propertyCase:conflict})).isError,true);
  const invalid=fixture();invalid.financing.downPaymentYen='0';assert.equal(value(await call(c,'bvr_validate',{propertyCase:invalid})).schemaValid,false);
  assert.equal((await call(c,'bvr_analyze',{frozenCase:freeze(fixture()),horizonMonths:1})).structuredContent.error.code,'SIMULATION_FAILED');
  assert.equal(value(await call(c,'bvr_version')).transport,'stdio');
});
test('MCP rejects tampering, ambiguous patches, file-path parameters and unknown resources',async t=>{
  const c=await connected(t),frozen=freeze(fixture()),tampered=structuredClone(frozen);tampered.case.property.purchasePriceYen++;
  assert.equal((await call(c,'bvr_analyze',{frozenCase:tampered})).structuredContent.error.code,'INVALID_FROZEN_CASE');
  assert.equal((await call(c,'bvr_analyze',{frozenCase:frozen,filePath:'private.json'})).structuredContent.error.code,'INVALID_ARGUMENTS');
  assert.equal((await call(c,'bvr_analyze',{frozenCase:frozen,horizonMonths:'360'})).structuredContent.error.code,'INVALID_ARGUMENTS');
  const definition={scenarios:[{name:'flat',patches:[{path:'/assumptions/annualPropertyGrowthRate',value:0}]}]};
  assert.equal((await call(c,'bvr_scenario',{frozenCase:frozen,preset:'core-sensitivity-v1',definition})).structuredContent.error.code,'INVALID_SCENARIO');
  assert.equal((await call(c,'bvr_scenario',{frozenCase:frozen,definition:{scenarios:[{name:'not-allowed',patches:[{path:'/etc/passwd',value:1}]}]}})).structuredContent.error.code,'INVALID_SCENARIO');
  await assert.rejects(()=>call(c,'no_such_tool'));
  await assert.rejects(()=>c.readResource({uri:'file:///private.json'}));
  assert.deepEqual(frozen,freeze(fixture()));
});
test('MCP bundle runs without node_modules or core modules, from a path with spaces',async t=>{
  const folder=mkdtempSync(join(tmpdir(),'bvr MCP packaged '));mkdirSync(join(folder,'dist/mcp'),{recursive:true});
  cpSync(join(root,'dist/mcp'),join(folder,'dist/mcp'),{recursive:true});cpSync(join(root,'schemas'),join(folder,'schemas'),{recursive:true});cpSync(join(root,'references'),join(folder,'references'),{recursive:true});cpSync(join(root,'plugin.json'),join(folder,'plugin.json'));
  assert.ok(!readdirSync(folder).includes('node_modules'));
  const c=await connected(t,join(folder,'dist/mcp/server.mjs'),folder);
  const frozen=value(await call(c,'bvr_freeze',{propertyCase:fixture()})).frozenCase;
  assert.equal(value(await call(c,'bvr_analyze',{frozenCase:frozen})).leader,simulate(freeze(fixture())).leader);
});
