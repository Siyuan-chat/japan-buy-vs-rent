import {build} from 'esbuild';
import {readFileSync,writeFileSync,mkdirSync,cpSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
const output=resolve('artifacts/pages');
mkdirSync(output,{recursive:true});
cpSync('site',output,{recursive:true});
const calculator=resolve(output,'calculator');
mkdirSync(calculator,{recursive:true});
// Embed the existing JSON inputs and replace only Node's hash adapter.
// Financial, completion, evidence and scenario code is shared unchanged.
const browserAdapter={name:'browser-adapter',setup(b){
 b.onResolve({filter:/^\.\/transport\.js$/},()=>({path:resolve('src/browser/transport.js')}));
 b.onLoad({filter:/(engine|completion|web-comparison)\.mjs$/},({path})=>{
  let contents=readFileSync(path,'utf8');
  contents=contents.replace(/import \{\s*readFileSync\s*\} from 'node:fs';\r?\n/g,'');
  contents=contents.replace(/JSON\.parse\(readFileSync\(new URL\('([^']+)',\s*import\.meta\.url\),\s*'utf8'\)\)/g,(_,file)=>JSON.stringify(JSON.parse(readFileSync(resolve(dirname(path),file),'utf8'))));
  contents=contents.replace("import { createHash } from 'node:crypto';","import {sha256} from '@noble/hashes/sha2.js';\nimport {bytesToHex} from '@noble/hashes/utils.js';");
  contents=contents.replace("createHash('sha256').update(canonical(x)).digest('hex')","bytesToHex(sha256(new TextEncoder().encode(canonical(x))))");
  return {contents,loader:'js'};
 });
}};
await build({entryPoints:['web/app.js'],outfile:resolve(calculator,'app.js'),bundle:true,platform:'browser',format:'esm',target:'es2022',plugins:[browserAdapter],legalComments:'external'});
// A separately importable build lets tests compare every output against Node.
await build({entryPoints:['src/browser/transport.js'],outfile:resolve(calculator,'engine.mjs'),bundle:true,platform:'browser',format:'esm',target:'es2022',plugins:[browserAdapter],legalComments:'external'});
let html=readFileSync('web/index.html','utf8');
function replace(before,after){if(!html.includes(before))throw new Error('Web template changed: '+before);html=html.replace(before,after);}
replace('href="/web/style.css"','href="style.css"');
replace('href="/"','href="../"');
replace('src="/web/app.js"','src="app.js"');
replace('ローカル計算 · 中古分譲マンション','ブラウザー内計算 · インストール不要');
replace('物件URLを貼るだけで、掲載情報と比較賃料を調べて分析。税金・保険・諸費用は根拠と幅付きで補完。','購入価格と専有面積から、購入・賃貸を今すぐ比較。分かる家賃や費用は追加でき、不明分は推定方法と幅を示して補完します。');
replace('物件URLを貼り付けて比較してください。頭金や金利など、分かる個人条件だけ追加入力できます。','購入価格と専有面積を入力してください。金利・頭金・家賃など、分かる条件も追加できます。');
replace('<div class="url-entry">','<div class="url-entry" hidden>');
replace('<div id="fields"></div>','<p class="notice">オンライン版は手入力・JSON に対応しています。物件 URL の自動取得は <a href="../#start">ローカル版・MCP</a> で利用できます。</p><div id="fields"></div>');
replace('<details id="manual-tools">','<details id="manual-tools" open>');
replace('URLを使わず手入力・保存JSONで比較（任意）','物件情報・費用の入力 / JSON 読み込み');
replace('物件を調べて比較 <span>→</span>','この条件で比較 <span>→</span>');
replace('まずは物件URLから','価格と面積を入力して比較');
replace('システムのブラウザーでローカルページを開いて保存してください。','システムのブラウザーでこのページを開いて保存してください。');
replace('公開の物件URLと検索語だけを掲載サイトへ送信します。頭金・資金などの個人条件はこの端末内で計算し、外部送信・保存しません。','入力・JSON はこのブラウザー内で計算し、サーバーへ送信・自動保存しません。保存した JSON を共有する場合は個人条件を確認してください。');
writeFileSync(resolve(calculator,'index.html'),html);
cpSync('web/style.css',resolve(calculator,'style.css'));
cpSync('LICENSE.md',resolve(calculator,'LICENSE.md'));
writeFileSync(resolve(calculator,'THIRD_PARTY_NOTICES.md'),'# @noble/hashes 2.4.0\n\n'+readFileSync('node_modules/@noble/hashes/LICENSE','utf8'));
console.log(JSON.stringify({ok:true,output,mode:'browser-only',sharedFinancialEngine:true}));
