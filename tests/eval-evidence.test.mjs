import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
for(const name of ['2026-11-18','2026-11-18-financial','2026-11-18-mcp','2026-11-18-completion','2026-11-18-web-planning','2026-11-18-web-url','2026-11-18-mcp-url']) {
const folder=new URL('../evals/results/'+name+'/',import.meta.url);
test('published '+name+' manifest resolves to complete byte-preserved evidence',()=>{
  const manifest=JSON.parse(readFileSync(new URL('summary.json',folder),'utf8'));
  for(const entry of manifest.archive) {
    const bytes=readFileSync(new URL(entry.path,folder));
    assert.equal(bytes.length,entry.bytes,entry.path+' size');
    assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256,entry.path+' digest');
  }
});
}
