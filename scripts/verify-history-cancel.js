// Playwright CLI run-code against an owned synthetic App/History fixture; no production data.
async page=>{
 const base=new URL(page.url()).origin;
 if(!['127.0.0.1','localhost'].includes(new URL(base).hostname)||new URL(base).port==='4310')throw Error('Owned isolated loopback fixture required');
 const browser=page.context().browser(),results=[],errors=[],assert=(ok,message)=>{if(!ok)throw Error(message);};
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:{width:mobile?390:1360,height:mobile?844:950},hasTouch:mobile,reducedMotion:'reduce'}),p=await context.newPage();
  const requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push({method:r.method(),url:r.url()}));p.on('dialog',d=>d.accept());
  await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
  await p.addInitScript(()=>{
   const original=window.fetch.bind(window),probe=window.__historyCancel={mode:'normal',calls:0,entries:[]};
   window.fetch=(input,init={})=>{
    if(!String(input).startsWith('/api/history?'))return original(input,init);
    probe.calls++;if(probe.mode==='normal')return original(input,init);
    const honors=probe.mode==='honor',entry={aborted:false,settled:false,release:null};probe.entries.push(entry);
    return new Promise((resolve,reject)=>{
     const fail=()=>{entry.aborted=true;if(honors){entry.settled=true;reject(new DOMException('Synthetic abort','AbortError'));}};
     init.signal?.addEventListener('abort',fail,{once:true});
     entry.release=async failure=>{if(entry.settled)return;try{if(failure)throw Error('synthetic late failure');const response=await original(input,{...init,signal:undefined});resolve(response);}catch(e){reject(e);}finally{entry.settled=true;}};
    });
   };
  });
  try{
   const proof=await(await p.request.get(base+'/__proof')).json();await p.goto(base);
   const surface=p.locator(mobile?'.mobile-office':'.app');await surface.locator(mobile?'.mo-connection':'.connection.connected').waitFor();
   if(mobile)await surface.getByRole('navigation',{name:'모바일 화면',exact:true}).getByRole('button',{name:'기록',exact:true}).click();
   const panel=surface.getByRole('region',{name:'과거 활동 조회와 인계',exact:true});if(!mobile)await panel.locator('summary').first().click();
   const apply=panel.locator('form button[type="submit"]'),cancel=panel.getByRole('button',{name:'조회 대기 취소',exact:true}),scope=panel.locator('.history-scope');
   const mode=async value=>p.evaluate(value=>window.__historyCancel.mode=value,value),frames=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const hold=async action=>{await mode('ignore');const n=await p.evaluate(()=>window.__historyCancel.entries.length);await action();await p.waitForFunction(n=>window.__historyCancel.entries.length===n+1,n);return n;};
   const release=async(index,failure=false)=>{await p.evaluate(({index,failure})=>{void window.__historyCancel.entries[index].release(failure);},{index,failure});await p.waitForFunction(index=>window.__historyCancel.entries[index].settled,index);await frames();};
   const cancelNow=async()=>{await cancel.focus();if(mobile)await cancel.tap();else await cancel.press('Enter');await p.waitForFunction(mobile=>document.querySelector((mobile?'.mobile-office':'.app')+' .history-handoff button[aria-disabled]')?.getAttribute('aria-disabled')==='true',mobile);assert(await cancel.evaluate(e=>e===document.activeElement),'cancel retains focus');};
   assert(await cancel.getAttribute('aria-disabled')==='true','idle cancel unavailable');await mode('honor');await apply.click();await p.waitForFunction(()=>window.__historyCancel.entries.length===1);await cancelNow();
   assert(await scope.count()===0&&await panel.getByRole('alert').count()===0,'initial cancellation leaves no result/error');assert(await p.evaluate(()=>window.__historyCancel.entries[0].aborted),'AbortSignal delivered');
   const idleCalls=await p.evaluate(()=>window.__historyCancel.calls);await cancel.evaluate(e=>e.click());await frames();assert(await p.evaluate(()=>window.__historyCancel.calls)===idleCalls,'idle cancellation does not query');
   await mode('normal');await apply.click();await scope.waitFor();await p.waitForFunction(mobile=>document.querySelector((mobile?'.mobile-office':'.app')+' .history-scope')?.textContent?.includes('불러온 50건'),mobile);
   await panel.getByRole('checkbox',{name:/근거 \d+ 선택/}).first().check();await panel.getByRole('button',{name:'선택 근거로 인계 초안 만들기',exact:true}).click();
   const notes=panel.getByRole('textbox',{name:'수동 메모',exact:true}),preview=panel.getByRole('textbox',{name:'인계 묶음 미리보기',exact:true});await notes.fill('취소 후에도 보존할 수동 초안');
   const retained={scope:await scope.innerText(),preview:await preview.inputValue(),notes:await notes.inputValue(),selected:await panel.locator('.history-records input:checked').count(),form:await panel.locator('form').evaluate(e=>[...e.querySelectorAll('input,select')].map(x=>[x.getAttribute('aria-label')||x.type,x.type==='checkbox'?x.checked:x.value]))};
   const unchanged=async()=>{assert(await scope.innerText()===retained.scope,'retained result/page count');assert(await preview.inputValue()===retained.preview,'retained preview');assert(await notes.inputValue()===retained.notes,'retained notes');assert(await panel.locator('.history-records input:checked').count()===retained.selected,'retained selection');assert(JSON.stringify(await panel.locator('form').evaluate(e=>[...e.querySelectorAll('input,select')].map(x=>[x.getAttribute('aria-label')||x.type,x.type==='checkbox'?x.checked:x.value])))===JSON.stringify(retained.form),'retained input conditions');};
   const next=panel.getByRole('button',{name:'다음 구간 조회',exact:true}),latePage=await hold(()=>next.click());await cancelNow();await unchanged();await release(latePage);await unchanged();assert(await panel.getByRole('alert').count()===0,'late success ignored');
   const lateFailure=await hold(()=>apply.click());await cancelNow();const newest=await hold(()=>apply.click());await release(lateFailure,true);assert(await apply.isDisabled(),'old finally cannot unlock newer query');assert(await panel.getByRole('alert').count()===0,'late failure ignored');await cancelNow();await unchanged();await release(newest);await unchanged();
   // A successful new query remains possible and follows the existing explicit draft-discard policy.
   await mode('normal');await apply.click();await p.waitForFunction(mobile=>!document.querySelector((mobile?'.mobile-office':'.app')+' .history-handoff fieldset')?.disabled,mobile);assert(await panel.locator('.handoff-compose').count()===0,'fresh success discards confirmed old draft');assert(await panel.locator('.history-records input:checked').count()===0,'fresh success resets selection');
   const total=await p.evaluate(()=>window.__historyCancel.calls);assert(total===6,'only six explicitly requested History reads');await frames();assert(await p.evaluate(()=>window.__historyCancel.calls)===total,'no automatic query');
   if(mobile){await p.setViewportSize({width:740,height:390});await cancel.scrollIntoViewIfNeeded();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'landscape overflow');}
   await cancel.scrollIntoViewIfNeeded();await p.screenshot({path:`output/playwright/history-cancel-${mobile?'mobile':'desktop'}.png`});
   const after=await(await p.request.get(base+'/__proof')).json();assert(JSON.stringify(after)===JSON.stringify(proof),'server sources/manual state unchanged');assert(!requests.some(r=>!['GET','HEAD'].includes(r.method)),'no app writes');assert(!(await p.locator('body').innerText()).includes('PRIVATE_HISTORY_CANARY'),'private fixture excluded');
   results.push({mobile,initialAbort:true,nextPageLateSuccessIgnored:true,lateFailureIgnoredDuringNewQuery:true,resultSelectionDraftInputPreserved:true,newQueryAfterCancel:true,focusPreserved:true,explicitQueries:total,serverStateUnchanged:true,appWrites:0});
  }catch(e){await p.screenshot({path:`output/playwright/history-cancel-${mobile?'mobile':'desktop'}-failure.png`}).catch(()=>{});throw e;}finally{await context.close();}
 }
 assert(!errors.length,errors.join('\n'));return {passed:true,results,pageErrors:errors,physicalDevices:false,actualServerCancellationConfirmed:false};
}
