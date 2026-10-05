import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
// JavaScript-compatible TypeScript subset; runtime contains the exact same source.
mkdirSync(new URL('../dist/core/', import.meta.url), {recursive:true});
writeFileSync(new URL('../dist/core/engine.mjs', import.meta.url), readFileSync(new URL('../src/core/engine.ts', import.meta.url), 'utf8'));
console.log(JSON.stringify({ok:true,output:'dist/core/engine.mjs'}));
