import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const check = spawnSync(process.execPath, ['node_modules/typescript/bin/tsc','-p','tsconfig.json'], {stdio:'inherit'});
if (check.status !== 0) process.exit(check.status ?? 1);
writeFileSync(new URL('../dist/core/engine.mjs',import.meta.url),readFileSync(new URL('../src/node/engine.mjs',import.meta.url),'utf8').replace("from '../core/index.js'", "from './index.js'"));
console.log(JSON.stringify({ok:true, output:'dist/core', strictTypecheck:true}));
