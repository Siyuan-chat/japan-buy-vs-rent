import test from 'node:test';
import assert from 'node:assert/strict';
import{mkdtempSync,copyFileSync}from'node:fs';
import{tmpdir}from'node:os';
import{join}from'node:path';
import{pathToFileURL}from'node:url';
import{execFileSync}from'node:child_process';
test('bundled listing parser runs without node_modules and decodes target facts',()=>{
 const folder=mkdtempSync(join(tmpdir(),'bvr listing reader ')),entry=join(folder,'listing-research.mjs');copyFileSync(new URL('../dist/web/listing-research.mjs',import.meta.url),entry);
 const html='<h1>テスト住戸</h1><table><tr><th>物件名</th><td>テスト住戸</td></tr><tr><th>価格</th><td>5000万円</td></tr><tr><th>専有面積</th><td>70m2</td></tr></table>';
 const script="const m=await import("+JSON.stringify(pathToFileURL(entry).href)+");console.log(m.parseSalePage("+JSON.stringify(html)+",'https://suumo.jp/ms/chuko/tokyo/sc_koto/nc_1/','2026-11-18').propertyCase.property.purchasePriceYen);";
 assert.equal(execFileSync(process.execPath,['--input-type=module','-e',script],{encoding:'utf8'}).trim(),'50000000');
});
