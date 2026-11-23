import {statSync,writeFileSync} from 'node:fs';
import {Store} from '../../server/store.ts';
import type {Session,Observation} from '../../shared/contracts.ts';

// Parent supplies a new temporary DB and kills this owned process after the second commit.
if (!process.send) throw Error('IPC fixture only');
const file=process.argv[2];
writeFileSync(file,'',{flag:'wx'});
const store=new Store(file);
const at='2026-11-01T00:00:00.000Z';
const session:Session={id:'s',projectId:'p',checkout:'fixture',version:'fixture',phase:'active',activity:'editing',summary:'first',activeTools:{},lastEventAt:at,lastObservedAt:at};
const event:Observation={key:'first',sessionId:'s',projectId:'p',occurredAt:at,observedAt:at,kind:'tool.started',activity:'editing',summary:'fixture',evidence:{source:'rollout',file:'fixture.jsonl',lineOffset:0,historical:true}};
store.historyVersion();
store.saveBoard({revision:1,tasks:[],collaborations:[]});
store.db.exec('PRAGMA synchronous=FULL; PRAGMA wal_autocheckpoint=0; PRAGMA wal_checkpoint(TRUNCATE)');
store.append(event,session);
const prefix=statSync(file+'-wal').size;
store.append({...event,key:'second',kind:'tool.completed',summary:'x'.repeat(16384)}, {...session,summary:'second'});
process.on('message',()=>{}); // Keep the connection open; no graceful SQLite close.
process.send({prefix,bytes:statSync(file+'-wal').size});
