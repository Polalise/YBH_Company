// Playwright CLI run-code; requires scripts/mobile-runtime-probe.ts on a non-4310 loopback port.
async page=>{
 const url=new URL(page.url()),base=url.origin,browser=page.context().browser(),results=[],errors=[];
 const assert=(ok,message)=>{if(!ok)throw Error(message);};
 assert(['127.0.0.1','localhost'].includes(url.hostname)&&url.port&&url.port!=='4310','Use an isolated loopback fixture');
 const stats=()=>page.request.get(base+'/__mobile/scenario?name=stats').then(r=>r.json());
 assert((await stats()).ids?.cat?.startsWith('mobile-'),'Synthetic mobile fixture required');await page.goto('about:blank');
 for(const name of ['desktop-activity','mobile-activity','same-seq-error','work-only-update','projection-only-update','normal-get','reverse-get','reconnect-lower-seq','bootstrap-refresh-order']){
  const mobile=name==='mobile-activity'||name==='projection-only-update',context=await browser.newContext({viewport:{width:mobile?390:1280,height:900}}),p=await context.newPage(),held=[];
  let intercept=false,bootstrap=false;
  const release=async(entry,change)=>{if(entry.released)return;entry.released=true;const next=JSON.parse(entry.body);change?.(next);await entry.route.fulfill({status:200,headers:entry.headers,body:JSON.stringify(next)});entry.done();};
  try{
   p.on('pageerror',error=>errors.push(error.message));
   await p.addInitScript(()=>{
    window.__frames=[];window.__sources=[];window.__muteSnapshots=false;const Native=window.EventSource;
    window.EventSource=class extends Native{
     constructor(...args){
      super(...args);window.__sources.push(this);let state,revision;
      super.addEventListener('snapshot',event=>window.__frames.push(JSON.parse(event.data)));
      super.addEventListener('baseline',event=>{
       const full=JSON.parse(event.data);state=full.snapshot;revision=full.revision;
       window.__frames.push(state);this.baselines=(this.baselines||0)+1;
      });
      super.addEventListener('delta',event=>{
       const patch=JSON.parse(event.data);
       if(!state||patch.base!==revision||patch.revision<=revision)throw Error('Invalid delta chain in fixture');
       state={...state,...patch.changes};for(const key of patch.removed)delete state[key];
       revision=patch.revision;window.__frames.push(state);this.deltas=(this.deltas||0)+1;
      });
     }
     addEventListener(type,listener,options){
      if(['snapshot','baseline','delta'].includes(type))return super.addEventListener(type,event=>{if(!window.__muteSnapshots)listener.call(this,event);},options);
      return super.addEventListener(type,listener,options);
     }
     close(){this.__closed=true;super.close();}
    };
    window.__emitSnapshot=next=>window.__sources.at(-1).dispatchEvent(new MessageEvent('snapshot',{data:JSON.stringify(next)}));
   });
   const reset=await p.request.get(base+'/__mobile/scenario?name=reset').then(r=>r.json()),id=reset.ids.cat;
   await p.goto(base);let surface=p.locator(mobile?'.mobile-office':'.app');
   const openMobile=async()=>{surface=p.locator('.mobile-office');await surface.locator('.mo-connection').filter({hasText:'연결됨'}).waitFor();await surface.getByRole('combobox',{name:'프로젝트 선택'}).selectOption('mobile-fixture');await surface.getByRole('navigation',{name:'모바일 화면'}).getByRole('button',{name:'작업',exact:true}).click();};
   if(mobile){await openMobile();await surface.getByRole('navigation',{name:'모바일 화면'}).getByRole('button',{name:'직원',exact:true}).click();await surface.locator(`.mo-employee[data-session-id="${id}"]`).click();await surface.getByRole('navigation',{name:'모바일 화면'}).getByRole('button',{name:'작업',exact:true}).click();}
   else{await surface.locator('.connection.connected').waitFor();await surface.locator('.session-row').filter({hasText:'검증 고양이 · 자료 확인'}).click();}
   await p.route('**/api/snapshot',async route=>{
    if(!intercept){await route.continue();return;}
    const response=await route.fetch(),body=await response.text();
    if(bootstrap){const next=JSON.parse(body);next.lastSeq=1;next.observer={...next.observer,status:'error',error:'낮은 seq 부트스트랩'};await route.fulfill({status:200,headers:response.headers(),body:JSON.stringify(next)});return;}
    await new Promise(done=>held.push({route,body,headers:response.headers(),done,released:false}));
   });
   const create=async(title)=>{const board=surface.locator('.task-board');await board.getByRole('button',{name:'작업 추가',exact:true}).click();await board.getByLabel('작업 제목',{exact:true}).fill(title);await board.getByRole('button',{name:'작업 저장',exact:true}).click();};
   const waitHeld=async count=>{for(let i=0;i<200&&held.length<count;i++)await p.waitForTimeout(25);assert(held.length===count,'Missing refresh GET: '+name);};
   const mark=(next,text)=>{next.observer={...next.observer,status:'error',error:text};};
   const marker=text=>surface.locator('.error-banner,.mo-notice').filter({hasText:text});
   const controlled=['normal-get','reverse-get','reconnect-lower-seq','bootstrap-refresh-order'].includes(name);
   if(controlled)await p.evaluate(()=>window.__muteSnapshots=true);
   intercept=true;await create('순서 검증 '+name);await waitHeld(1);const old=JSON.parse(held[0].body);
   if(name==='normal-get'){
    await release(held[0],next=>mark(next,'정상 GET 적용'));await marker('정상 GET 적용').waitFor();
    results.push({name,normalGetApplied:true});
   }else if(name==='reverse-get'){
    await p.setViewportSize({width:390,height:844});await openMobile();await create('두 번째 편집기 409');await waitHeld(2);
    await release(held[1],next=>mark(next,'나중 요청의 GET'));await marker('나중 요청의 GET').waitFor();
    await release(held[0],next=>mark(next,'이전 요청의 GET'));await p.waitForTimeout(200);
    assert(await marker('나중 요청의 GET').count()===1&&await marker('이전 요청의 GET').count()===0,'Reverse GET overwrote latest response');
    assert(await surface.getByLabel('작업 제목',{exact:true}).inputValue()==='두 번째 편집기 409','409 lost mobile draft');
    results.push({name,newerRequestWins:true,secondEditor409DraftPreserved:true});
   }else if(name==='bootstrap-refresh-order'){
    await p.setViewportSize({width:390,height:844});await openMobile();
    await p.evaluate(()=>window.__sources.at(-1).dispatchEvent(new Event('error')));
    await surface.getByRole('button',{name:'다시 연결',exact:true}).click();await waitHeld(2);
    await create('부트스트랩 중 편집기 409');await waitHeld(3);
    await release(held[2],next=>mark(next,'부트스트랩 뒤 최신 GET'));await marker('부트스트랩 뒤 최신 GET').waitFor();
    await release(held[1],next=>mark(next,'늦은 부트스트랩'));await p.waitForFunction(()=>window.__sources.length===2);
    await release(held[0]);await p.waitForTimeout(200);
    assert(await marker('부트스트랩 뒤 최신 GET').count()===1&&await marker('늦은 부트스트랩').count()===0,'Late bootstrap replaced a newer accepted refresh');
    results.push({name,newerRefreshWinsOverBootstrap:true,oldConnectionGetRejected:true});
   }else if(name==='reconnect-lower-seq'){
    await p.evaluate(()=>window.__sources.at(-1).dispatchEvent(new Event('error')));bootstrap=true;
    await surface.getByRole('button',{name:'다시 연결',exact:true}).click();await marker('낮은 seq 부트스트랩').waitFor();
    await p.waitForFunction(()=>window.__sources.length===2);await p.evaluate(()=>{window.__muteSnapshots=false;const next=structuredClone(window.__frames.at(-1));next.lastSeq=0;next.observer={...next.observer,status:'error',error:'낮은 seq 새 SSE'};window.__emitSnapshot(next);});
    await marker('낮은 seq 새 SSE').waitFor();await release(held[0]);await p.waitForTimeout(200);assert(await marker('낮은 seq 새 SSE').count()===1,'Old connection GET replaced restart snapshot');
    const sources=await p.evaluate(()=>({created:window.__sources.length,active:window.__sources.filter(s=>!s.__closed).length}));assert(sources.created===2&&sources.active===1,'Reconnect leaked EventSource');
    results.push({name,bootstrapSeq:1,newSseSeq:0,oldGetRejected:true,sources,scope:'Real replacement connection; lower counters injected at bootstrap GET and native EventSource dispatch boundary'});
   }else{
    const kind=name==='same-seq-error'?'collector-error':name==='work-only-update'?'work-stale':name==='projection-only-update'?'projection-recovery':'move';
    await p.request.get(base+'/__mobile/scenario?name='+kind);
    await p.waitForFunction(({id,kind})=>{const s=window.__frames.at(-1);return kind==='move'?s?.sessions.find(x=>x.id===id)?.activity==='executing':kind==='collector-error'?s?.observer.status==='error':kind==='work-stale'?s?.observer.work?.stale:!!s?.sessions.find(x=>x.id===id)?.projectionRecovery;},{id,kind});
    const latest=await p.evaluate(()=>window.__frames.at(-1));let field,text;
    if(kind==='move'){if(mobile)await surface.getByRole('navigation',{name:'모바일 화면'}).getByRole('button',{name:'직원',exact:true}).click();field=mobile?surface.locator(`.mo-employee[data-session-id="${id}"] .mo-location`):surface.locator('.session-facts>div').filter({hasText:'마지막 활동'});text=mobile?'서버실':'명령 실행';}
    else if(kind==='collector-error'){field=marker('검증용 수집 오류');text='검증용 수집 오류';}
    else if(kind==='work-stale'){field=marker('검증용 Work 갱신 실패');text='검증용 Work 갱신 실패';}
    else{await surface.getByRole('navigation',{name:'모바일 화면'}).getByRole('button',{name:'직원',exact:true}).click();field=surface.locator(`.mo-employee[data-session-id="${id}"] .mo-location`);text='작업 위치 재확인 중';}
    await field.filter({hasText:text}).waitFor();await release(held[0]);await p.waitForTimeout(200);assert((await field.textContent()).includes(text),'Old GET reverted '+name);
    if(mobile)assert(await surface.locator(`.mo-employee[data-session-id="${id}"]`).getAttribute('aria-pressed')==='true','Mobile selection lost');
    else assert((await surface.locator('.session-row[aria-pressed=true]').textContent()).includes('검증 고양이'),'Desktop selection lost');
    if(kind!=='move')assert(old.lastSeq===latest.lastSeq&&old.board.revision===latest.board.revision,'Expected unchanged counters');
    results.push({name,heldSeq:old.lastSeq,sseSeq:latest.lastSeq,oldGetRejected:true,selectionPreserved:true});
   }
   const transport=await p.evaluate(()=>window.__sources.map(source=>({baselines:source.baselines||0,deltas:source.deltas||0})));
   assert(transport[0].baselines>0&&transport[0].deltas>0,'Missing negotiated baseline/delta: '+name);
   assert((await stats()).clients===1,'Expected one real SSE client for '+name);
  }finally{for(const entry of held)await release(entry);await context.close();}
 }
 assert(errors.length===0,'Page errors: '+errors.join('; '));await page.request.get(base+'/__mobile/scenario?name=reset');
 return {fixtureOnly:true,results,errors,scope:'Real built App/manual POST/HTTP snapshot/SSE. Normal and reverse GET mute SSE to isolate HTTP request ordering; lower-seq payloads are injected at client ingress. No operating DB/collector/model.'};
}
