import assert from 'node:assert/strict';
import { readFileSync,mkdirSync,writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { freeze,simulate,scenarios } from '../dist/core/engine.mjs';
const pluginRoot=resolve(process.argv[2]??'.'),out=resolve(process.argv[3]??'artifacts/mcp-installed-smoke');
mkdirSync(out,{recursive:true});
const entry=resolve(pluginRoot,'dist/mcp/server.mjs');
const c=new Client({name:'bvr-installed-acceptance',version:'1.0.0'}),transport=new StdioClientTransport({command:process.execPath,args:[entry],cwd:pluginRoot,stderr:'pipe'});
let stderr='';transport.stderr.on('data',d=>stderr+=d);const calls=[];
async function call(name,args={}) {const r=await c.callTool({name,arguments:args});calls.push({name,isError:r.isError??false,structuredContent:r.structuredContent});return r;}
try {
  await c.connect(transport);
  const toolNames=(await c.listTools()).tools.map(t=>t.name);assert.equal(toolNames.length,7);
  const version=(await call('bvr_version')).structuredContent;
  const source=JSON.parse(readFileSync(new URL('../fixtures/legacy-colab.json',import.meta.url),'utf8'));
  assert.equal((await call('bvr_validate',{propertyCase:source})).structuredContent.analysisReady,true);
  const f=(await call('bvr_freeze',{propertyCase:source})).structuredContent.frozenCase;assert.deepEqual(f,freeze(source));
  const analyzed=(await call('bvr_analyze',{frozenCase:f})).structuredContent;assert.deepEqual(analyzed,{...simulate(f),timeSeries:[]});
  const stressed=(await call('bvr_scenario',{frozenCase:f,preset:'core-sensitivity-v1'})).structuredContent;assert.deepEqual(stressed,scenarios(f));
  assert.equal((await call('bvr_freeze',{propertyCase:{}})).isError,true);
  const altered=structuredClone(f);altered.case.property.purchasePriceYen++;
  assert.equal((await call('bvr_analyze',{frozenCase:altered})).structuredContent.error.code,'INVALID_FROZEN_CASE');
  const resource=await c.readResource({uri:'bvr://schemas/property-case'});assert.equal(JSON.parse(resource.contents[0].text).type,'object');
  assert.equal(stderr,'');
  const receipt={status:'PASS',pluginRoot,entrySha256:createHash('sha256').update(readFileSync(entry)).digest('hex'),version,toolNames,resourceReadable:true,engineEquality:true,scenarioCount:stressed.scenarios.length,inputHash:f.inputHash,decision:analyzed.decision,noExternalApiKey:true};
  writeFileSync(resolve(out,'receipt.json'),JSON.stringify(receipt,null,2)+'\n');writeFileSync(resolve(out,'calls.json'),JSON.stringify(calls,null,2)+'\n');console.log(JSON.stringify(receipt));
} finally {await c.close();}
