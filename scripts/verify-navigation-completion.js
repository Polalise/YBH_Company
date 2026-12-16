// Real isolated HTTP/SSE UI acceptance; synthetic sessions, no model calls.
async (page,fixture)=>{
 const base=new URL(page.url()).origin,browser=page.context().browser(),results=[],errors=[],stamp=Date.now();
 const assert=(ok,message)=>{if(!ok)throw Error(message);};
 const {protocol,hostname,port}=new URL(base),auth=fixture?{Authorization:`Bearer ${fixture.token}`} : {};
 assert(protocol==='http:'&&hostname==='127.0.0.1'&&Number(port)>=1024&&!['4310','4311'].includes(port),'Use a dedicated loopback fixture.');
 if(fixture){
  const r=await page.request.get(base+'/__probe/capture-identity',{headers:auth,maxRedirects:0});
  assert(r.ok(),'Owned fixture identity response');
  const identity=await r.json();
  assert(identity.kind==='ybh-mobile-runtime-capture/v1'&&identity.id===fixture.id&&identity.synthetic===true&&identity.state==='memory','Owned synthetic fixture');
 }else assert(port==='4391','Use the owned 4391 synthetic fixture.');
 const scenario=async(p,name)=>{const r=await p.request.get(base+'/__mobile/scenario?name='+name);assert(r.ok(),'scenario '+name);};
 for(const mode of ['desktop','mobile','blocked-storage']){
  const context=await browser.newContext({viewport:{width:mode==='mobile'?390:1360,height:mode==='mobile'?844:950},hasTouch:mode==='mobile',extraHTTPHeaders:auth}),p=await context.newPage(),writes=[];
  try{
   p.setDefaultTimeout(15000);
   p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.method()!=='GET')writes.push(r.method()+' '+r.url());});
   if(mode==='blocked-storage')await p.addInitScript(()=>{const get=Storage.prototype.getItem,set=Storage.prototype.setItem;Storage.prototype.getItem=function(k){if(k.startsWith('devspace:project-favorites:'))throw Error('blocked');return get.call(this,k);};Storage.prototype.setItem=function(k,v){if(k.startsWith('devspace:project-favorites:'))throw Error('blocked');return set.call(this,k,v);};});
   await scenario(p,'reset');await p.goto(base);await p.bringToFront();const surface=p.locator(mode==='mobile'?'.mobile-office':'.app'),pins=surface.getByRole('region',{name:'현재 탭 프로젝트 핀'});
   await pins.getByRole('button',{name:/mobile-fixture\) 프로젝트 핀$/}).waitFor();const snap=await p.request.get(base+'/api/snapshot').then(r=>r.json()),project=snap.projects.find(p=>p.id==='mobile-fixture'),session=snap.sessions.find(s=>s.projectId===project.id&&s.provider==='codex');
   const pin=()=>pins.getByRole('button',{name:project.name+' ('+project.id+') 프로젝트 핀',exact:true});
   if(mode==='mobile')await pin().tap();else await pin().click();assert(await pin().getAttribute('aria-pressed')==='true','pin toggles');
   if(mode==='blocked-storage'){await pins.getByText(/브라우저 저장/).last().waitFor();assert(await pin().getAttribute('aria-pressed')==='true','blocked storage memory pin usable');results.push({mode,memoryFallback:true,writes});continue;}
   await p.reload();await pin().waitFor();assert(await pin().getAttribute('aria-pressed')==='true','pin survives reload');
   await pins.getByText('개인 표시 이름·색',{exact:true}).click();await pins.getByLabel('개인 프로젝트 이름',{exact:true}).fill('내 검증 구역');await pins.getByLabel('개인 프로젝트 색',{exact:true}).fill('#7546a0');await pins.getByRole('button',{name:'개인 표시 저장',exact:true}).click();await pins.getByRole('button',{name:/내 검증 구역 · 원래 이름/}).waitFor();
   assert(snap.workspaceRoot==='F:/synthetic-mobile-fixture'&&session.version==='fixture','staff writes require synthetic sessions');
   const other=snap.sessions.find(s=>s.projectId===project.id&&s.provider==='claude'&&s.version==='fixture');
   const ref=({id,provider,projectId})=>({id,provider,projectId});
   const key=s=>JSON.stringify([s.provider,s.projectId,s.id]);
   let directory=snap.directory;
   const editDirectory=async(type,data)=>{
    const {generation,revision}=directory;
    const r=await p.request.post(base+'/api/directory',{headers:{Origin:base,'X-Office-Intent':'manual'},data:{type,data,generation,revision},maxRedirects:0});
    assert(r.ok(),`synthetic directory ${type}: ${r.status()}`);
    directory=await r.json();
   };
   const sameName='동명 검증 직원',renamed='이름 변경 검증 직원';
   for(const s of [session,other]){
    await editDirectory('employee.save',{name:sameName,role:'합성 검증',species:'fox'});
    await editDirectory('session.link',{employeeId:directory.employees.at(-1).id,sessionId:s.id,provider:s.provider,projectId:s.projectId});
   }
   const firstEmployee=directory.links.find(link=>link.sessionId===session.id).employeeId;
   assert(firstEmployee!==directory.links.find(link=>link.sessionId===other.id).employeeId,'two distinct same-name employees');
   const bookmarkDetails=pins.locator('details').filter({has:p.getByText(/^세션 북마크 ·/)});
   const picker=pins.getByLabel('북마크할 현재 세션',{exact:true});
   const identity=s=>`${s.provider} · ${s.projectId} · ${s.id}`;
   const row=s=>bookmarkDetails.getByRole('listitem').filter({hasText:identity(s)});
   const waitOption=(s,name)=>picker.getByText(`${name?`직원 ${name} · 관측 제목 `:''}${s.title} · ${identity(s)}`,{exact:true}).waitFor({state:'attached'});
   const waitRow=async(s,name)=>{
    await row(s).getByText(name?`직원 ${name}`:s.title,{exact:true}).waitFor();
    if(name)await row(s).getByText(`관측 제목 ${s.title}`,{exact:true}).waitFor();
   };
   const openBookmark=async s=>{
    await row(s).getByRole('button',{name:'북마크 세션 열기',exact:true}).click();
    await surface.locator(`[data-quick-session-detail][data-session-id="${s.id}"]`).waitFor();
   };
   await pins.getByText(/^세션 북마크 ·/).click();
   for(const s of [session,other]){
    await waitOption(s,sameName);
    await picker.selectOption(key(s));
    await pins.getByRole('button',{name:'선택 세션 북마크 전환',exact:true}).click();
    await waitRow(s,sameName);
   }
   await p.reload();await pin().waitFor();await pins.getByRole('button',{name:/내 검증 구역 · 원래 이름/}).waitFor();await pins.getByText(/^세션 북마크 ·/).click();
   await waitRow(session,sameName);await waitRow(other,sameName);await picker.selectOption(key(session));
   await bookmarkDetails.screenshot({path:'output/playwright/navigation-completion/bookmarks-'+mode+'-'+stamp+'.png'});
   await editDirectory('employee.save',{id:firstEmployee,name:renamed,role:'합성 검증',species:'fox'});
   await waitOption(session,renamed);await waitRow(session,renamed);
   await waitOption(other,sameName);await waitRow(other,sameName);
   await openBookmark(other);await openBookmark(session);
   await editDirectory('session.unlink',{sessionId:session.id});
   await waitOption(session);await waitRow(session);
   await waitRow(other,sameName);
   assert(await row(session).getByText(`관측 제목 ${session.title}`,{exact:true}).count()===0,'unlinked bookmark uses its observed fallback');
   await openBookmark(other);await openBookmark(session);
   const stored=await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('devspace:project-favorites:')).map(k=>JSON.parse(localStorage.getItem(k))));
   assert(stored.length===1&&JSON.stringify(stored[0].bookmarks)===JSON.stringify([ref(session),ref(other)]),'only exact bookmark identities stored after rename and unlink');
   const reduced=surface.getByRole('checkbox',{name:'움직임 줄이기',exact:true});await reduced.check();assert(await reduced.isChecked(),'reduced motion native control');const trigger=surface.getByRole('button',{name:/명령 찾기/});if(mode==='mobile'){await trigger.tap();await surface.getByRole('dialog').getByRole('button',{name:'닫기',exact:true}).tap();}await trigger.focus();await p.keyboard.press('Control+k');const dialog=surface.getByRole('dialog');await dialog.waitFor();const input=dialog.getByRole('searchbox',{name:'명령 검색',exact:true});await input.fill('검증');await input.press('Enter');assert(await dialog.isVisible(),'input Enter does not dispatch');await p.keyboard.press('Escape');assert(await trigger.evaluate(e=>e===document.activeElement),'Escape restores origin');
   const search=pins.getByRole('searchbox',{name:'핀할 프로젝트 찾기',exact:true});await search.focus();await p.keyboard.press('Control+k');assert(!await dialog.isVisible(),'editable Ctrl+K preserved');
   const panel=surface.getByRole('region',{name:'주의 사건 목록'});await panel.getByRole('button',{name:'사건 목록 열기',exact:true}).click();await scenario(p,'attention-input');await panel.locator('[data-incident-kind=input]').filter({hasText:'합성 입력 요청'}).waitFor();
   const next=panel.getByRole('button',{name:'다음 사건',exact:true});await next.focus();await p.keyboard.press('n');assert(await next.evaluate(e=>e===document.activeElement),'N retains navigation focus');await p.keyboard.press('Enter');const evidence=surface.getByRole('region',{name:'선택한 사건 근거'});await evidence.waitFor();await p.waitForFunction(()=>document.activeElement?.classList.contains('attention-evidence'));assert(await evidence.evaluate(e=>e===document.activeElement),'explicit Enter focuses exact evidence');
   if(mode==='mobile'){await next.tap();await p.waitForFunction(()=>document.activeElement?.classList.contains('attention-evidence'));}else{const camera=surface.getByRole('button',{name:'선택 세션 위치로 화면 이동',exact:true});await camera.focus();await camera.press('Enter');assert(await camera.evaluate(e=>e===document.activeElement),'camera keeps explicit user focus');}await search.focus();await scenario(p,'attention-replay');await p.waitForTimeout(100);assert(await search.evaluate(e=>e===document.activeElement),'replay preserves user focus');
   if(mode==='desktop'){await p.setViewportSize({width:740,height:844});await p.waitForTimeout(100);assert(!await p.evaluate(()=>document.activeElement?.classList.contains('attention-evidence')),'surface change does not focus old incident');await p.setViewportSize({width:1360,height:950});await p.waitForTimeout(100);assert(!await p.evaluate(()=>document.activeElement?.classList.contains('attention-evidence')),'surface return does not focus old incident');}await p.screenshot({path:'output/playwright/navigation-completion/'+mode+'-'+stamp+'.png',fullPage:true});
   await scenario(p,'directory-reset');await p.waitForFunction(()=>[...document.querySelectorAll('.project-pins button[aria-pressed]')].every(e=>e.getAttribute('aria-pressed')==='false'));assert(await pins.getByText('저장된 세션 북마크 없음',{exact:true}).count()===1,'generation replacement does not restore bookmarks');
   const after=await p.request.get(base+'/api/snapshot').then(r=>r.json());assert(after.sessions.find(s=>s.id===session.id).activity==='input','navigation does not resolve input');assert(writes.length===0,'no mutation HTTP requests from the page');results.push({mode,persistence:true,alias:true,bookmark:true,bookmarkStaff:true,paletteKeyboard:true,attentionFocus:true,generationIsolation:true,writes});
  }finally{await context.close();}
 }
 assert(errors.length===0,'page errors: '+errors.join(';'));return {results,errors,stamp};
}
