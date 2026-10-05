import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,sep} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8'};
const server=createServer(async(req,res)=>{
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return;}
  let path;try{path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400);res.end();return;}
  if(path==='/')path='/web/index.html';
  const allowed=path==='/web/index.html'||path==='/web/style.css'||path==='/web/app.js'||path==='/web/form-model.js'||/^\/dist\/core\/[a-z-]+\.js$/.test(path);
  const absolute=resolve(root,'.'+path);
  if(!allowed||!absolute.startsWith(root+sep)&&!absolute.startsWith(root)){res.writeHead(404);res.end();return;}
  try{const data=await readFile(absolute);const ext=path.slice(path.lastIndexOf('.'));res.writeHead(200,{'Content-Type':mime[ext]??'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"});res.end(req.method==='HEAD'?undefined:data);}catch{res.writeHead(404);res.end();}
});
const port=Number(process.env.BVR_PORT??4173);server.on('error',e=>{console.error(e.message);process.exitCode=1;});server.listen(port,'127.0.0.1',()=>console.log(`Buy vs Rent ready: http://127.0.0.1:${port}`));
