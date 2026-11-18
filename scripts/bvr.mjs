#!/usr/bin/env node
import {readFileSync, writeFileSync} from 'node:fs';
import {VERSION, SCHEMA_VERSION, validate, freeze, simulate, scenarios, canonical, schemaErrors} from '../dist/core/engine.mjs';
import {prepareCase} from '../dist/core/completion.mjs';
const args=process.argv.slice(2), command=args.shift(), options={};
let input;
try {
  for(let i=0;i<args.length;i++) {
    if(args[i].startsWith('--')) {const key=args[i].slice(2); if(!['out','horizon','checkpoints','definition','preset','comparables'].includes(key)||!args[i+1]||args[i+1].startsWith('--')||key in options) throw new Error('Invalid option '+args[i]); options[key]=args[++i];}
    else if(!input) input=args[i]; else throw new Error('Unexpected argument');
  }
  const allowed={version:[],prepare:['out','comparables'],validate:[],freeze:['out'],analyze:['out','horizon','checkpoints'],scenario:['out','horizon','checkpoints','definition','preset']};
  if(!(command in allowed)||Object.keys(options).some(k=>!allowed[command].includes(k))) throw new Error('Invalid command/options');
  const read=p=>JSON.parse(readFileSync(p,'utf8'));
  const c=command==='version'?null:read(input), opts={};
  if(options.horizon) opts.horizon=Number(options.horizon);
  if(options.checkpoints) opts.checkpoints=options.checkpoints.split(',').map(Number);
  let result;
  if(command==='version') result={engineVersion:VERSION,schemaVersion:SCHEMA_VERSION};
  if(command==='prepare') {const comparables=options.comparables?read(options.comparables):[];const errors=schemaErrors(comparables,read(new URL('../schemas/rent-comparables.schema.json',import.meta.url)));if(errors.length)throw Object.assign(new Error('Invalid rent comparables'),{code:2,detail:errors});result=prepareCase(c,comparables);}
  if(command==='validate') {result=validate(c);if(!result.schemaValid) process.exitCode=2;}
  if(command==='freeze') {if(!options.out) throw new Error('freeze requires --out');result=freeze(c);}
  if(command==='analyze') result=simulate(c,opts);
  if(command==='scenario') {
    if(options.preset&&options.preset!=='core-sensitivity-v1'||options.preset&&options.definition||!options.preset&&!options.definition) throw Object.assign(new Error('Choose a known preset or definition'),{code:6});
    const d=options.definition?read(options.definition):null;
    if(d) {const s=read(new URL('../schemas/scenario-definition.schema.json',import.meta.url));const e=schemaErrors(d,s);if(e.length) throw Object.assign(new Error('Invalid scenario schema'),{code:6,detail:e});}
    result=scenarios(c,d?.scenarios,opts);
  }
  if(options.out) writeFileSync(options.out,canonical(result)+'\n',{flag:'wx'});
  console.log(JSON.stringify(result));
} catch(e) {
  process.exitCode=Number.isInteger(e.code)?e.code:command==='freeze'?4:command==='analyze'?5:command==='scenario'?6:2;
  console.error(e.message);console.log(JSON.stringify({ok:false,exitCode:process.exitCode,error:e.message,...(e.detail?{detail:e.detail}:{})}));
}
