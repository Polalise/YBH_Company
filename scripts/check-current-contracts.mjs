import {readFileSync,existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=file=>readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n');
const doc=read('docs/CURRENT_CONTRACT.md'),rooms=JSON.parse(read('src/office/room-designs.json'));
const capacity=read('src/office/layout.ts').match(/function roomCapacity\(room:string\)\{return room==='([^']+)'\?(\d+):(\d+);\}/);
assert(capacity,'roomCapacity contract changed; review documentation and checker');
const rows=['| ID | 방 | 크기 | 작업점 | 방 표시 상한 |','| --- | --- | --- | ---: | ---: |',
 ...rooms.map(room=>'| '+[room.id,room.name,room.size.join(' × '),room.stations.length,room.id===capacity[1]?Number(capacity[2]):Number(capacity[3])].join(' | ')+' |')].join('\n');
assert.equal(doc.split('<!-- room-contract:start -->\n')[1]?.split('\n<!-- room-contract:end -->')[0],rows,'Room table differs from actual source');
assert.equal(rooms.length,12);assert.equal(rooms.reduce((n,room)=>n+room.stations.length,0),40);
const projects=JSON.parse(read('config/projects.json')).projects;
for(const project of projects)assert(doc.includes(project.name+'('+project.id+')'),'Registered project omitted: '+project.id);
const mobile=read('src/mobile/MobileScene.tsx');
assert(mobile.includes("import {Office} from '../Office.tsx'")&&mobile.includes('roomDefinitions.map'),'Mobile renderer contract changed; review docs');
for(const file of ['docs/CURRENT_CONTRACT.md','docs/READING_CURRENT_AND_HISTORY.md']){
 for(const match of read(file).matchAll(/\]\(([^\s)]+)\)/g)){
  if(/^[a-z]+:/i.test(match[1])||match[1].startsWith('#'))continue;
  const target=decodeURIComponent(match[1].split('#')[0]);
  assert(existsSync(path.resolve(root,path.dirname(file),target)),file+' has missing link '+target);
 }
}
console.log(JSON.stringify({rooms:rooms.length,stations:40,projects:projects.length,mobileSharedRenderer:true,localLinks:'passed',scope:'source/document consistency; not runtime or deployment validation'}));
