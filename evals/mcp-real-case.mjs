import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync}from'node:fs';
import{resolve}from'node:path';
import{Client}from'@modelcontextprotocol/sdk/client/index.js';
import{StdioClientTransport}from'@modelcontextprotocol/sdk/client/stdio.js';
const [input,pluginRoot,output='artifacts/mcp-real-case',comparablesFile]=process.argv.slice(2);
if(!input||!pluginRoot)throw new Error('Usage: mcp-real-case CASE_JSON INSTALLED_PLUGIN_ROOT [OUTPUT_DIR] [RENT_COMPARABLES_JSON]');
let propertyCase=JSON.parse(readFileSync(input,'utf8'));const out=resolve(output);mkdirSync(out,{recursive:true});
const client=new Client({name:'real-property-agent',version:'1.0.0'}),transport=new StdioClientTransport({command:process.execPath,args:[resolve(pluginRoot,'dist/mcp/server.mjs')],cwd:resolve(pluginRoot),stderr:'pipe'});
let stderr='';transport.stderr.on('data',x=>stderr+=x);const calls=[];
async function call(name,args={}){const result=await client.callTool({name,arguments:args});calls.push({name,arguments:args,result});writeFileSync(resolve(out,'mcp-calls.json'),JSON.stringify(calls,null,2)+'\n');return result;}
try{
  await client.connect(transport);
  const version=(await call('bvr_version')).structuredContent;
  await client.readResource({uri:'bvr://schemas/property-case'});
  let preparation;
  if(comparablesFile){const prepared=await call('bvr_prepare',{propertyCase,rentComparables:JSON.parse(readFileSync(comparablesFile,'utf8'))});assert.ok(!prepared.isError,JSON.stringify(prepared));preparation=prepared.structuredContent;propertyCase=preparation.propertyCase;writeFileSync(resolve(out,'preparation.json'),JSON.stringify(preparation,null,2)+'\n');}
  const validation=(await call('bvr_validate',{propertyCase})).structuredContent;
  writeFileSync(resolve(out,'validation.json'),JSON.stringify(validation,null,2)+'\n');
  const frozen=await call('bvr_freeze',{propertyCase});
  if(!validation.analysisReady){assert.equal(frozen.isError,true);assert.equal(frozen.structuredContent.error.code,validation.schemaValid?'CASE_NOT_READY':'INVALID_CASE');const summary={status:'AWAITING_INPUT',actualMcpCalls:true,client:'official SDK calling installed stdio plugin',version,validation,freezeBlocked:true,financialResultProduced:false};writeFileSync(resolve(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');console.log(JSON.stringify(summary));}
  else{
    assert.ok(!frozen.isError);const frozenCase=frozen.structuredContent.frozenCase;
    const analyzed=await call('bvr_analyze',{frozenCase}),stress=await call('bvr_scenario',{frozenCase,...(preparation?{definition:preparation.scenarioDefinition}:{preset:'core-sensitivity-v1'})});assert.ok(!analyzed.isError&&!stress.isError);
    const summary={status:'ANALYZED',actualMcpCalls:true,client:'official SDK calling installed stdio plugin',version,inputHash:frozenCase.inputHash,...(preparation?{completionProfile:preparation.profile,filledFieldCount:preparation.filled.length,hypotheticalAssets:preparation.hypotheticalAssets,requiredUpfrontYen:preparation.requiredUpfrontYen,affordabilityAssessed:false,warnings:preparation.warnings}:{}),leader:analyzed.structuredContent.leader,decision:analyzed.structuredContent.decision,breakEven:analyzed.structuredContent.breakEven,scenarios:stress.structuredContent.scenarios};writeFileSync(resolve(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');console.log(JSON.stringify(summary));
  }
  assert.equal(stderr,'');
}finally{await client.close();}
