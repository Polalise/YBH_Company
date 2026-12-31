import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandDetail,fileTarget,patchDetail,webDetail,webTarget } from '../server/work-detail.ts';
import { normalize,reduce } from '../server/normalize.ts';
import { Store } from '../server/store.ts';
import type { Session } from '../shared/contracts.ts';
const session:Session={id:'a',projectId:'nest',checkout:'F:\\DevSpace\\Nest',version:'test',phase:'active',activity:'neutral',summary:'',lastEventAt:'2026-10-20T00:00:00Z',lastObservedAt:'2026-10-20T00:00:00Z',activeTools:{}};
const context={session,key:'metadata',file:'fixture',offset:0,historical:true};
test('literal file reads show targets without persisting shell text, external absolute paths or expressions',()=>{
  const d=commandDetail('Get-Content -Raw "docs/디자인 안내.md"; Get-Content -LiteralPath src/Office.tsx -TotalCount 12',session.checkout)!;
  assert.deepEqual(d.targets.map(x=>x.name),['docs/디자인 안내.md','src/Office.tsx']);
  assert.equal(fileTarget('C:\\Users\\someone\\private\\notes.md',session.checkout)?.name,'notes.md');
  assert.equal(fileTarget('F:\\DevSpace\\Nest\\src\\App.tsx',session.checkout)?.name,'src/App.tsx');
  assert.equal(fileTarget('F:/DevSpace/Nest/src/App.tsx',session.checkout)?.name,'src/App.tsx');
  assert.equal(fileTarget('F:/DevSpace/private/notes.md',session.checkout)?.name,'notes.md');
  assert.equal(commandDetail('Get-Content $(Read-Secret)',session.checkout),undefined);
  assert.equal(commandDetail('echo "hello; Get-Content never-read.txt"',session.checkout),undefined);
  assert.equal(commandDetail("@'\nGet-Content never-read.txt\n'@ | node",session.checkout),undefined);
  assert.ok(!JSON.stringify(d).includes('Get-Content'));
});
test('edits show changed files but never inspect or copy diff content',()=>{
  const d=patchDetail({'src/login.ts':{type:'update',unified_diff:'password=private-secret'},'src/login.test.ts':{type:'add'}},session.checkout)!;
  assert.equal(d.targets.length,2);assert.match(d.label,/src\/login.ts/);assert.ok(!JSON.stringify(d).includes('private-secret'));
  const e=normalize({type:'event_msg',timestamp:'2026-10-20T01:00:00Z',payload:{type:'item_completed',item:{type:'FileChange',id:'patch',status:'completed',changes:{'src/Office.tsx':{type:'update',unified_diff:'private diff'}}}}},context)!;
  assert.equal(e.detail?.targets[0].name,'src/Office.tsx');assert.ok(!JSON.stringify(e).includes('private diff'));
});
test('web search results are labelled as results, URLs lose credentials/query/hash, snippets and prompts stay out',()=>{
  const d=webDetail({action:{type:'search'},query:'private query',results:[{title:'공식 문서',url:'https://example.com/docs?token=private#secret',snippet:'private snippet'}]})!;
  assert.match(d.label,/검색 결과/);assert.equal(d.targets[0].url,'https://example.com/docs');assert.ok(!JSON.stringify(d).includes('private'));
  assert.equal(webTarget('javascript:alert(1)'),undefined);assert.equal(webTarget('https://user:password@example.com'),undefined);
  const e=normalize({type:'event_msg',timestamp:'2026-10-20T01:00:00Z',payload:{type:'item_completed',item:{type:'Extension',kind:'web.search',id:'search',action:{type:'search'},results:[{title:'원본 자료',url:'https://example.com/source'}]}}},context)!;
  assert.equal(e.activity,'searching');assert.equal(e.detail?.targets[0].name,'원본 자료');
});
for(const kind of ['webhook','research_note','web.search.extra','pre_web_search',['web.search'],{toString:'web.search'},null,undefined,1,true]){
  test(`Extension ignores unsupported kind ${JSON.stringify(kind)} on start and completion`,()=>{
    for(const type of ['item_started','item_completed']){
      assert.equal(normalize({type:'event_msg',payload:{type,item:{type:'Extension',kind}}},context),undefined);
    }
  });
}
test('tool requests remain requests and wrapper code contributes only literal tool metadata',()=>{
  const e=normalize({type:'event_msg',timestamp:'2026-10-20T01:00:00Z',payload:{type:'item_started',item:{type:'McpToolCall',id:'web',server:'web',tool:'run',arguments:{open:[{ref_id:'https://example.com/docs?secret=1'}]}}}},context)!;
  assert.equal(e.activity,'searching');assert.match(e.detail!.label,/요청/);assert.equal(e.detail!.targets[0].url,'https://example.com/docs');
  const wrapped=normalize({type:'response_item',timestamp:'2026-10-20T01:00:00Z',payload:{type:'custom_tool_call',name:'exec',call_id:'outer',input:'await tools.web__run({open: []})'}},context)!;
  assert.equal(wrapped.activity,'searching');assert.equal(wrapped.kind,'tool.started');assert.equal(wrapped.detail,undefined);
  assert.ok(!JSON.stringify(wrapped).includes('await tools'));
  assert.equal(commandDetail('yarn test',session.checkout)?.label,'테스트 실행');assert.equal(commandDetail('yarn build',session.checkout)?.label,'빌드·타입 검사');
});
test('metadata can enrich the existing event on replay without duplicates or altered provenance',()=>{
  const store=new Store(':memory:');try{
    const e=normalize({type:'event_msg',timestamp:'2026-10-20T01:00:00Z',payload:{type:'item_completed',item:{type:'FileChange',id:'patch',status:'completed',changes:{'src/Office.tsx':{type:'update'}}}}},context)!;
    store.append({...e,detail:undefined},reduce(session,e));store.append({...e,observedAt:'2026-10-21T00:00:00Z',evidence:{...e.evidence,historical:false}},reduce(session,e));
    const rows=store.after(0);assert.equal(rows.length,1);assert.equal(rows[0].detail?.targets[0].name,'src/Office.tsx');assert.equal(rows[0].observedAt,e.observedAt);assert.equal(rows[0].evidence.historical,true);
  }finally{store.close();}
});
