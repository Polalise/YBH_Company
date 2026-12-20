import http from 'node:http';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {stat} from 'node:fs/promises';
import {createRequestHandler} from '../server/http.ts';
import type {Snapshot} from '../shared/contracts.ts';
const port=Number(process.env.OFFICE_PORT||4393);
if(!Number.isInteger(port)||port<1024||port>65535||[4310,4311].includes(port)||process.env.OFFICE_STATE_FILE!==':memory:')throw Error('Explicit isolated port and memory fixture marker required');
const distRoot=path.resolve('dist');if(!(await stat(path.join(distRoot,'demo.html'))).isFile())throw Error('Build the synthetic demo first');
const id='synthetic-demo-'+randomUUID(),clients=new Set<http.ServerResponse>();
const handler=createRequestHandler({port,distRoot,clients,after:()=>[],snapshot:()=>{throw Error('No snapshot/data source in synthetic demo fixture');}});
const server=http.createServer((req,res)=>{
 const url=new URL(req.url||'/',`http://127.0.0.1:${port}`);
 if(req.headers.host!==`127.0.0.1:${port}`||req.socket.remoteAddress!=='127.0.0.1'){res.writeHead(403).end();return;}
 if(url.pathname==='/__demo/identity'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({schema:'ybh-synthetic-demo-probe/v1',id,synthetic:true,source:'bundled-fixed-fixture',models:false,database:false}));return;}
 if(url.pathname.startsWith('/api/')){res.writeHead(403,{'Content-Type':'application/json','Cache-Control':'no-store'}).end('{"error":"Synthetic demo has no data API"}');return;}
 void handler(req,res);
});
await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
console.log(JSON.stringify({id,url:`http://127.0.0.1:${port}/demo.html`,synthetic:true,models:false,database:false}));
const stop=()=>{for(const client of clients)client.destroy();server.closeAllConnections();server.close();};process.once('SIGINT',stop);process.once('SIGTERM',stop);
