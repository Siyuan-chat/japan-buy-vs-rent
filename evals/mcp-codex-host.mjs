// Read-only Codex inventory probe. No chat, model turn, or other server tool call.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { writeFileSync,mkdirSync } from 'node:fs';
const codex=process.argv[2]??'codex',out=process.argv[3]??'artifacts/mcp-codex-host';mkdirSync(out,{recursive:true});
const proc=spawn(codex,['app-server','--listen','stdio://'],{stdio:['pipe','pipe','pipe'],windowsHide:true});
const pending=new Map();let seq=0;proc.stderr.on('data',()=>{});
const lines=createInterface({input:proc.stdout});
lines.on('line',line=>{let msg;try{msg=JSON.parse(line);}catch{return;}
  if(msg.id!=null&&pending.has(msg.id)){const p=pending.get(msg.id);pending.delete(msg.id);clearTimeout(p.timer);msg.error?p.reject(new Error(JSON.stringify(msg.error))):p.resolve(msg.result);}
});
function request(method,params){return new Promise((resolve,reject)=>{const id=++seq,timer=setTimeout(()=>reject(new Error('Deadline: '+method)),60000);pending.set(id,{resolve,reject,timer});proc.stdin.write(JSON.stringify({id,method,params})+'\n');});}
try {
  await request('initialize',{clientInfo:{name:'bvr-plugin-acceptance',version:'1.0.0'},capabilities:{experimentalApi:true,explicitGatewayOauth:true}});
  proc.stdin.write(JSON.stringify({method:'initialized',params:{}})+'\n');
  const response=await request('mcpServerStatus/list',{limit:10,serverName:'japan-buy-vs-rent',detail:'toolsAndAuthOnly'});
  const server=response.data.find(x=>x.name==='japan-buy-vs-rent');assert.ok(server);
  const toolNames=Object.keys(server.tools??{});assert.equal(toolNames.length,7);assert.ok(toolNames.includes('bvr_analyze_url'));assert.ok(server.serverCapabilities.tools);
  const receipt={status:'PASS',name:server.name,toolNames,serverCapabilities:server.serverCapabilities,noModelTurnStarted:true};
  writeFileSync(out+'/receipt.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
} finally {for(const p of pending.values())clearTimeout(p.timer);lines.close();proc.stdin.end();proc.kill();}
