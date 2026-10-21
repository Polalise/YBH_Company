import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Store } from './store.ts';
import { mutateBoard } from './board.ts';
import { Collector } from './collector.ts';
import { createBroadcast,createRequestHandler } from './http.ts';
import type { OfficeConfig } from '../shared/contracts.ts';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const config=JSON.parse(await readFile(path.join(root,'config/projects.json'),'utf8')) as OfficeConfig;
if(!Array.isArray(config.projects)||new Set(config.projects.map(p=>p.id)).size!==config.projects.length||!config.projects.every(p=>/^[a-z0-9_-]+$/.test(p.id)&&path.isAbsolute(p.root))||config.observer.pollMs<250)throw new Error('Invalid project registry');
const port=Number(process.env.OFFICE_PORT||4310);if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('Invalid OFFICE_PORT');
const clients=new Set<http.ServerResponse>();const store=new Store(process.env.OFFICE_STATE_FILE||path.join(root,'.office/office.sqlite'));
let collector:Collector;
const broadcast=createBroadcast(()=>collector.snapshot(),clients);
collector=new Collector(config,store,broadcast);
const production=process.argv.includes('--production');
const vite=production?undefined:await (await import('vite')).createServer({root,server:{middlewareMode:true},appType:'spa'});
const editBoard=(input:unknown)=>{const board=mutateBoard(store,config,collector.snapshot().sessions,input);broadcast();return board;};
const server=http.createServer(createRequestHandler({port,distRoot:path.join(root,'dist'),vite,snapshot:()=>collector.snapshot(),after:seq=>store.after(seq),clients,editBoard}));
await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
console.log(`DevSpace Office: http://127.0.0.1:${port} (${production?'production':'development'}, observing + manual board)`);
await collector.start();
// The store closes only after any in-flight poll has finished with it.
async function shutdown(){await collector.stop();for(const res of clients)res.end();await vite?.close();server.close();store.close();}
process.once('SIGINT',()=>void shutdown());process.once('SIGTERM',()=>void shutdown());
