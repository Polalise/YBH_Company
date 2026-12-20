import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {fileURLToPath} from 'node:url';
export function checkDispositionCoverage(expected,actual){
 assert.equal(new Set(actual).size,actual.length,'Duplicate disposition path');
 assert.deepEqual([...actual].sort(),[...expected].sort(),'Missing or extra disposition path');
}
export function readDispositionPaths(document,id){
 const start=`<!-- doc-dispositions:${id}:start -->`,end=`<!-- doc-dispositions:${id}:end -->`;
 assert.equal(document.split(start).length,2,'Exactly one section start required');assert.equal(document.split(end).length,2,'Exactly one section end required');
 const body=document.split(start)[1].split(end)[0];assert(body!==document.split(start)[1],'Section end must follow start');
 return [...body.matchAll(/^\| \[(docs\/[^\]]+)\]\([^)]*\) \|/gm)].map(m=>m[1]);
}
function main(){const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),backlog=JSON.parse(read('docs/IMPROVEMENT_BACKLOG.json')),document=read('docs/READING_CURRENT_AND_HISTORY.md'),counts={};
 for(const id of ['U006','U007']){const expected=backlog.items.find(x=>x.id===id).sourceRefs.filter(x=>x.startsWith('auditDocument:')).map(x=>x.slice(14)),actual=readDispositionPaths(document,id);checkDispositionCoverage(expected,actual);for(const p of actual)assert(fs.existsSync(path.join(root,p)),'Missing source document '+p);counts[id]=actual.length;}
 console.log(JSON.stringify({sourceDocumentCoverage:counts,scope:'Exact original auditDocument coverage only; not semantic/current-runtime/fragment certification'}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main();
