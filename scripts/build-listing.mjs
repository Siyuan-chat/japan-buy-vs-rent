import {build} from 'esbuild';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
const result=await build({entryPoints:{'listing-research':'src/node/listing-research.mjs','url-analysis':'src/node/url-analysis.mjs'},outdir:'dist/web',outExtension:{'.js':'.mjs'},bundle:true,platform:'node',format:'esm',target:'node20',external:['canvas'],metafile:true,legalComments:'external',banner:{js:"import {createRequire as __createRequire} from 'node:module'; const require=__createRequire(import.meta.url);"}});
const packages=new Set();
for(const input of Object.keys(result.metafile.inputs)){const p=input.split('node_modules/').at(-1);if(p!==input)packages.add(p.startsWith('@')?p.split('/').slice(0,2).join('/'):p.split('/')[0]);}
let notices='# Bundled listing reader dependencies\n\n';
for(const name of [...packages].sort()){const dir=resolve('node_modules',name),info=JSON.parse(readFileSync(resolve(dir,'package.json'),'utf8')),licenses=readdirSync(dir).filter(x=>/^(licen[cs]e|copying)(\.|$)/i.test(x));if(!licenses.length)throw new Error('Missing license: '+name);notices+='\n## '+name+' '+info.version+'\n\n'+licenses.map(f=>readFileSync(resolve(dir,f),'utf8')).join('\n')+'\n';}
writeFileSync('dist/web/THIRD_PARTY_NOTICES.md',notices);
console.log(JSON.stringify({ok:true,output:'dist/web/listing-research.mjs',bundledDependencies:[...packages].sort()}));
