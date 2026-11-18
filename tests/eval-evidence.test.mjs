import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const folder=new URL('../evals/results/2026-11-18/',import.meta.url);
test('published evaluation manifest resolves to complete byte-preserved evidence',()=>{
  const manifest=JSON.parse(readFileSync(new URL('summary.json',folder),'utf8'));
  for(const entry of manifest.archive) {
    const bytes=readFileSync(new URL(entry.path,folder));
    assert.equal(bytes.length,entry.bytes,entry.path+' size');
    assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256,entry.path+' digest');
  }
});
