import { mkdirSync,copyFileSync,readdirSync,writeFileSync } from 'node:fs';
import { resolve,join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const marketplace=resolve(root,'artifacts/plugin-marketplace'),plugin=join(marketplace,'plugins/japan-buy-vs-rent');
mkdirSync(plugin,{recursive:true});
const included=new Set();
function copy(relative) {
  const target=join(plugin,relative);mkdirSync(resolve(target,'..'),{recursive:true});copyFileSync(join(root,relative),target);
  included.add(relative);
}
for(const f of ['LICENSE.md','plugin.json','mcp.json','docs/financial-model-review.md','docs/mcp.md'])copy(f);
for(const folder of ['dist/mcp','schemas','references'])for(const f of readdirSync(join(root,folder),{withFileTypes:true}).filter(f=>f.isFile()))copy(folder+'/'+f.name);
function check(folder,prefix='') {
  for(const item of readdirSync(folder,{withFileTypes:true})) {
    const name=prefix+item.name;
    if(item.isDirectory()) {
      if(![...included].some(p=>p.startsWith(name+'/')))throw new Error('Unexpected package directory; use a clean output: '+name);
      check(join(folder,item.name),name+'/');
    } else if(!included.has(name))throw new Error('Unexpected package file; use a clean output: '+name);
  }
}
check(plugin);
const catalog={name:'japan-buy-vs-rent-local',interface:{displayName:'Japan Buy vs Rent (Local)'},plugins:[{name:'japan-buy-vs-rent',source:{source:'local',path:'./plugins/japan-buy-vs-rent'},policy:{installation:'AVAILABLE',authentication:'ON_INSTALL'},category:'Productivity'}]};
mkdirSync(join(marketplace,'.agents/plugins'),{recursive:true});writeFileSync(join(marketplace,'.agents/plugins/marketplace.json'),JSON.stringify(catalog,null,2)+'\n');
console.log(JSON.stringify({ok:true,marketplaceRoot:marketplace,pluginRoot:plugin,dependenciesRequiredAtRuntime:'Node.js >=20 only; SDK bundled',userCaseFilesIncluded:false}));
