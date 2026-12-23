import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handoffExport,HANDOFF_EXPORT_MAX_BYTES as max} from '../src/handoff-export.ts';
import {emptyHandoffNotes,handoffText,makeHandoff,type HistoryPage} from '../shared/history.ts';

const at='2026-11-02T00:00:00.000Z';
const page=():HistoryPage=>({anchor:2,fetchedAt:at,filters:{projectId:'all',sessionId:'',from:'2026-11-01T00:00:00.000Z',to:at,failuresOnly:false},
 records:[{seq:2,key:'key-2',projectId:'p',projectName:'fixture',sessionId:'s',sessionName:'fixture',occurredAt:at,observedAt:at,kind:'tool.completed',activity:'reading',outcome:'failed',tool:'Read',toolId:'call',targets:[{kind:'file',name:'fixture.txt'}],source:{kind:'rollout',file:'fixture.jsonl',byteOffset:0,historical:true},partialSession:true}],
 coverage:{days:30,pageSize:50,scanLimit:5000,scanned:1,skipped:0,periodClamped:false,partialSession:true,byteLimited:false}});
const bundle=(notes='')=>{const p=page();return makeHandoff(p,p.records,['2:key-2'],{...emptyHandoffNotes(),notes},at);};
const bytes=(text:string)=>new TextEncoder().encode(text).length;
// Reads the document the way CommonMark does: the first line of only fence characters, at least as long, closes the block.
function body(markdown:string){
 const open=/^(`{3,})text\n/m.exec(markdown);assert(open);const fence=open[1],start=open.index+open[0].length,rest=markdown.slice(start);
 const close=new RegExp('(?:^|\\r\\n|\\r|\\n) {0,3}`{'+fence.length+',}[ \\t]*(?=\\r|\\n|$)').exec(rest);assert(close);
 const tail='\n'+fence+'\n';assert(rest.endsWith(tail));assert.equal(close.index+close[0].length,rest.length-1,'the first possible closing fence is the last line');
 return {text:rest.slice(0,-tail.length),fence};
}

test('Markdown keeps the whole handoff text literally, including notes, emoji and HTML',()=>{
 for(const notes of ['','한글 😀 👨‍👩‍👧','<b>HTML</b> <!-- c -->\n# 제목\n![i](http://127.0.0.1/x)\n[l](file:///x)','```\n코드\n```','   ```` \r\n``````\t\r~~~~\r끝','`'.repeat(5000)]){
  const b=bundle(notes),text=handoffText(b),out=handoffExport(b,text,'markdown'),parsed=body(out.text);
  assert.equal(parsed.text,text);assert(parsed.fence.length>Math.max(2,...[...text.matchAll(/`+/g)].map(m=>m[0].length)));
  assert.equal(out.type,'text/markdown;charset=utf-8');assert.equal(out.extension,'md');
  if(notes.includes('HTML'))assert.doesNotMatch(out.text.slice(0,out.text.indexOf(parsed.fence)),/HTML|127\.0\.0\.1|제목/);
 }
});

test('text ending in any line break still ends the block on its own line',()=>{
 for(const text of ['끝\n','끝\r\n','끝\r','```','끝\n```'])assert.equal(body(handoffExport(bundle(),text,'markdown').text).text,text);
});

test('Markdown refuses missing handoff text, while a handoff with blank notes is kept',()=>{
 assert.throws(()=>handoffExport(bundle(),'','markdown'),/인계 텍스트/);
 const b=bundle(''),text=handoffText(b);assert.match(text,/수동 메모: 미작성/);
 assert.equal(body(handoffExport(b,text,'markdown').text).text,text);assert.equal(handoffExport(b,text,'text').text,text);
});

test('the one MiB limit applies to final UTF-8 bytes in every format and never truncates',()=>{
 const b=bundle(),overhead=bytes(handoffExport(b,'a','markdown').text)-1;
 assert.equal(bytes(handoffExport(b,'a'.repeat(max-overhead),'markdown').text),max);
 assert.throws(()=>handoffExport(b,'a'.repeat(max-overhead+1),'markdown'),/1 MiB/);
 assert.throws(()=>handoffExport(b,'가'.repeat(Math.ceil(max/3)),'markdown'),/1 MiB/);
 // The longer fence counts too.
 assert.throws(()=>handoffExport(b,'`'.repeat(Math.ceil(max/3)),'markdown'),/1 MiB/);
 assert.equal(handoffExport(b,'a'.repeat(max),'text').text.length,max);assert.throws(()=>handoffExport(b,'a'.repeat(max+1),'text'),/1 MiB/);
});

test('text and JSON exports keep their previous content, type and extension',()=>{
 const b=bundle('메모'),text=handoffText(b);
 assert.deepEqual(handoffExport(b,text,'text'),{text,type:'text/plain;charset=utf-8',extension:'txt'});
 assert.deepEqual(handoffExport(b,text,'json'),{text:JSON.stringify(b,null,2),type:'application/json;charset=utf-8',extension:'json'});
});
