import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {comparePlanning} from '../src/node/web-comparison.mjs';
import {analyzeListing} from '../dist/web/url-analysis.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8'};
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"};
function readJson(req){return new Promise((ok,fail)=>{const chunks=[];let size=0,tooLarge=false;req.on('data',chunk=>{size+=chunk.length;if(size>1048576){if(!tooLarge){tooLarge=true;chunks.length=0;fail(Object.assign(new Error('Request too large'),{status:413}));}}else if(!tooLarge)chunks.push(chunk);});req.on('end',()=>{if(tooLarge)return;try{ok(JSON.parse(Buffer.concat(chunks).toString('utf8')));}catch{fail(Object.assign(new Error('Invalid JSON'),{status:400}));}});req.on('error',fail);});}
const json=(res,status,value)=>{res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value));};
const server=createServer(async(req,res)=>{
  const port=server.address().port,host=req.headers.host;
  if(!['127.0.0.1:'+port,'localhost:'+port].includes(host)){json(res,403,{ok:false,error:{message:'ローカルページからアクセスしてください。'}});return;}
  let path;try{path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400);res.end();return;}
  if(path==='/api/compare'||path==='/api/analyze-url'){
    if(req.method!=='POST'){json(res,405,{ok:false,error:{message:'比較ボタンから実行してください。'}});return;}
    if(req.headers.origin&&req.headers.origin!=='http://'+host){json(res,403,{ok:false,error:{message:'同じローカルページから実行してください。'}});return;}
    if(!req.headers['content-type']?.startsWith('application/json')){json(res,415,{ok:false,error:{message:'JSON 形式で送信してください。'}});return;}
    try{const input=await readJson(req);json(res,200,path==='/api/analyze-url'?await analyzeListing(input):comparePlanning(input));}catch(error){const status=error.status??([2,3,4,5,6].includes(error.code)?400:500);if(status===500)console.error(error);json(res,status,{ok:false,error:{code:error.code??status,message:status===413?'読み込むファイルは 1 MB 以下にしてください。':status===500?'計算に失敗しました。ローカルサーバーを確認してください。':status===422||error.status===400?error.message:'入力条件を確認してください。',detail:error.detail}});}return;
  }
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return;}
  if(path==='/')path='/web/index.html';
  const allowed=['/web/index.html','/web/style.css','/web/app.js','/web/form-model.js','/web/transport.js'].includes(path)||/^\/dist\/core\/[a-z-]+\.js$/.test(path);
  if(!allowed){res.writeHead(404);res.end();return;}
  try{const data=await readFile(resolve(root,'.'+path));const ext=path.slice(path.lastIndexOf('.'));res.writeHead(200,{...headers,'Content-Type':mime[ext]??'application/octet-stream'});res.end(req.method==='HEAD'?undefined:data);}catch{res.writeHead(404);res.end();}
});
server.on('error',e=>{console.error(e.message);process.exitCode=1;});
server.listen(Number(process.env.BVR_PORT??4173),'127.0.0.1',()=>console.log('Buy vs Rent ready: http://127.0.0.1:'+server.address().port));
