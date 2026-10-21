import { readdir, open } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';
const root=join(process.env.CODEX_HOME || join(homedir(),'.codex'),'sessions');
async function files(dir){const out=[];for(const e of await readdir(dir,{withFileTypes:true}).catch(()=>[])){if(e.isDirectory())out.push(...await files(join(dir,e.name)));else if(e.name.endsWith('.jsonl'))out.push(join(dir,e.name));}return out;}
const paths=(await files(root)).sort().slice(-18);
const kinds={};const examples={};const projects={};const itemShapes={};
for(const path of paths){const f=await open(path);try{const stat=await f.stat();const head=Buffer.alloc(Math.min(stat.size,32768));await f.read(head,0,head.length,0);const first=head.toString('utf8').split('\n')[0];try{const m=JSON.parse(first).payload;const cwd=m.cwd || 'unknown';projects[cwd]=(projects[cwd]||0)+1;examples.session_meta={keys:Object.keys(m),source:m.source};}catch{}
const offset=Math.max(0,stat.size-262144),b=Buffer.alloc(stat.size-offset);await f.read(b,0,b.length,offset);const lines=b.toString('utf8').split('\n');if(offset)lines.shift();for(const line of lines){try{const r=JSON.parse(line),p=r.payload||{},kind=r.type+':'+(p.type||'');kinds[kind]=(kinds[kind]||0)+1;if(!examples[kind])examples[kind]={keys:Object.keys(p),name:p.name || undefined,argumentKeys:typeof p.arguments==='string'?Object.keys(JSON.parse(p.arguments || '{}')):undefined};}catch{}}}finally{await f.close();}}
for(const path of paths.slice(-6)){const f=await open(path);try{const st=await f.stat();const b=Buffer.alloc(Math.min(st.size,524288));await f.read(b,0,b.length,Math.max(0,st.size-b.length));for(const line of b.toString('utf8').split('\n')){try{const r=JSON.parse(line);if(r.type==='event_msg'&&r.payload?.item){const i=r.payload.item;itemShapes[i.type]={keys:Object.keys(i),name:i.name,tool:i.tool,contentTypes:Array.isArray(i.content)?i.content.map(c=>c.type):undefined};}}catch{}}}finally{await f.close();}}
console.log(JSON.stringify({sampleFiles:paths.length,projects,kinds,shapes:examples,itemShapes},null,2));
