import { build } from 'esbuild';
import { readFileSync,writeFileSync,readdirSync } from 'node:fs';
import { resolve } from 'node:path';
const bundle=await build({entryPoints:['src/mcp/server.mjs'],outfile:'dist/mcp/server.mjs',bundle:true,platform:'node',format:'esm',target:'node20',external:['canvas'],legalComments:'external',metafile:true,banner:{js:"import { createRequire as __bvrCreateRequire } from 'node:module'; const require = __bvrCreateRequire(import.meta.url);"}});
const packages=new Set();
for(const path of Object.keys(bundle.metafile.inputs)) {
  const p=path.split('node_modules/').at(-1);
  if(p===path)continue;
  packages.add(p.startsWith('@')?p.split('/').slice(0,2).join('/'):p.split('/')[0]);
}
let notices='# Bundled MCP runtime dependencies\n\nThe project license is unchanged. The following third-party notices apply to bundled dependency code.\n';
for(const name of [...packages].sort()) {
  const folder=resolve('node_modules',name),info=JSON.parse(readFileSync(resolve(folder,'package.json'),'utf8'));
  const licenses=readdirSync(folder).filter(f=>/^(licen[cs]e|copying)(\.|$)/i.test(f));
  if(!licenses.length)throw new Error('Review missing license text for bundled dependency '+name);
  notices+='\n## '+name+' '+info.version+' ('+(info.license??'see text')+')\n\n'+licenses.map(f=>readFileSync(resolve(folder,f),'utf8')).join('\n')+'\n';
}
writeFileSync('dist/mcp/THIRD_PARTY_NOTICES.md',notices);
console.log(JSON.stringify({ok:true,output:'dist/mcp/server.mjs',bundledDependencies:[...packages].sort()}));
