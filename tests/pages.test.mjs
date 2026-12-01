import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import '../scripts/build-pages.mjs';
import {comparePlanning} from '../src/node/web-comparison.mjs';
import {parseForm,readImport,syntheticExample} from '../web/form-model.js';
const {compare}=await import('../artifacts/pages/calculator/engine.mjs');

test('browser matches Node for all months, hashes, completion and scenarios',async()=>{
 const examples=[
  {purchasePriceYen:6400,exclusiveAreaSqm:70},
  syntheticExample,
  {...syntheticExample,annualMortgageRate:0,downPaymentYen:0},
  {...syntheticExample,downPaymentYen:6400,initialLiquidAssetsYen:10000},
  {...syntheticExample,annualAlternativeReturn:-1,holdingPeriodYears:30},
  {...syntheticExample,comparableRentMonthlyYen:180000,managementFeeMonthlyYen:0,repairReserveMonthlyYen:18000}
 ];
 for(const values of examples){
  const request=parseForm(values).request;
  const result=await compare(request);
  assert.deepEqual(result,comparePlanning(request));
  const saved={...result,request};
  assert.deepEqual(await compare(readImport(JSON.parse(JSON.stringify(saved)))),result);
 }
});
test('browser rejects insufficient assets and conflicting source values like Node',async()=>{
 const insufficient=parseForm({...syntheticExample,initialLiquidAssetsYen:1}).request;
 const conflict=parseForm(syntheticExample).request;
 conflict.propertyCase.evidence.push({field:'/property/purchasePriceYen',value:1,category:'USER INPUT',note:'Conflicting value'});
 for(const request of [insufficient,conflict,{propertyCase:null},{propertyCase:{},rentComparables:[{}]}]){
  let expected;try{comparePlanning(request);}catch(error){expected=error;}
  assert.ok(expected);
  await assert.rejects(compare(request),error=>error.code===expected.code&&JSON.stringify(error.detail)===JSON.stringify(expected.detail));
 }
});
test('Pages ships relative assets without Node or HTTP comparison dependencies',()=>{
 const html=readFileSync('artifacts/pages/calculator/index.html','utf8');
 const js=readFileSync('artifacts/pages/calculator/app.js','utf8');
 assert.ok(html.includes('src="app.js"')&&html.includes('href="style.css"'));
 assert.ok(html.includes('ブラウザー内計算'));
 assert.ok(!/fetch\(|node:fs|node:crypto|\/api\/compare|\/api\/analyze-url/.test(js));
 assert.equal(readFileSync('artifacts/pages/calculator/LICENSE.md','utf8'),readFileSync('LICENSE.md','utf8'));
});

test('bundled calculator renders results, invalidates edits and resets without a server',async()=>{
 const {parseHTML}=await import('linkedom');
 const {document,Event}=parseHTML(readFileSync('artifacts/pages/calculator/index.html','utf8'));
 const originalDocument=globalThis.document,originalFormData=globalThis.FormData;
 globalThis.document=document;
 // linkedom supplies the DOM; provide the two native form methods it omits.
 globalThis.FormData=class{constructor(form){this.entries=[...form.querySelectorAll('input[name]')].filter(x=>!x.disabled).map(x=>[x.name,x.value]);}[Symbol.iterator](){return this.entries[Symbol.iterator]();}};
 const form=document.getElementById('calculator');
 form.reset=()=>{for(const input of form.querySelectorAll('input'))input.value='';};
 form.requestSubmit=()=>form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
 try{
  await import('../artifacts/pages/calculator/app.js');
  document.getElementById('example').onclick();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(document.getElementById('results').hidden,false);
  assert.match(document.getElementById('leader').textContent,/この条件では/);
  assert.equal(document.getElementById('scenario-rows').children.length,15);
  document.getElementById('preview-json').onclick();
  const saved=JSON.parse(document.getElementById('json-output').value);
  assert.deepEqual(saved.result,comparePlanning(saved.request).result);
  form.dispatchEvent(new Event('input',{bubbles:true}));
  assert.equal(document.getElementById('results').hidden,true);
  document.getElementById('clear').onclick();
  assert.equal(document.getElementById('manual-tools').open,true);
  form.requestSubmit();
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(document.getElementById('form-status').textContent,/購入価格/);
 }finally{globalThis.document=originalDocument;globalThis.FormData=originalFormData;}
});
