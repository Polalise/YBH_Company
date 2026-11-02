// Run with Playwright CLI against the isolated in-memory mobile-runtime-probe fixture.
async page=>{
 const base=new URL(page.url()).origin,browser=page.context().browser(),results=[],errors=[];
 if(new URL(base).port==='4310'||!['127.0.0.1','localhost'].includes(new URL(base).hostname))throw Error('Use an isolated loopback fixture.');
 const assert=(ok,message)=>{if(!ok)throw Error(message);};
 for(const mobile of [false,true]){
  const context=await browser.newContext({hasTouch:mobile,viewport:{width:mobile?390:1360,height:mobile?844:950}}),p=await context.newPage();
  try{
   p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{if(window.__copyFail)throw Error('synthetic denied');window.__copied=value;}}});});
   await p.request.get(base+'/__mobile/scenario?name=reset');await p.request.get(base+'/__mobile/scenario?name=history-seed');await p.goto(base);
   const surface=p.locator(mobile?'.mobile-office':'.app');await surface.locator(mobile?'.mo-connection[aria-label="관찰기 연결됨"]':'.connection.connected').waitFor();
   if(mobile)await surface.getByRole('navigation',{name:'모바일 화면'}).getByRole('button',{name:'기록',exact:true}).click();
   const panel=surface.getByRole('region',{name:'과거 활동 조회와 인계',exact:true});if(!mobile)await panel.locator('summary').first().click();
   const waitLoaded=total=>p.waitForFunction(({mobile,total})=>document.querySelector((mobile?'.mobile-office':'.app')+' .history-record-window > .history-caption')?.textContent?.includes('불러온 '+total+'건'),{mobile,total});
   const showLoaded=async total=>{while(await panel.locator('.history-records > li').count()<total){const before=await panel.locator('.history-records > li').count(),more=panel.getByRole('button',{name:'불러온 근거 더 표시',exact:true});assert(await more.getAttribute('aria-disabled')==='false','loaded rows can unfold locally');await more.click();await p.waitForFunction(({mobile,count})=>document.querySelectorAll((mobile?'.mobile-office':'.app')+' .history-records > li').length===count,{mobile,count:Math.min(total,before+10)});}assert(await panel.locator('.history-records > li').count()===total,'unfolded loaded total');};

   await panel.getByRole('button',{name:'조회 적용',exact:true}).click();await waitLoaded(50);assert(await panel.locator('.history-records > li').count()===10,'first loaded page initially renders10');await showLoaded(50);
   await panel.getByRole('button',{name:'다음 구간 조회',exact:true}).click();await waitLoaded(100);assert(await panel.locator('.history-records > li').count()===50,'next loaded page preserves display count');await showLoaded(100);
   const checks=panel.getByRole('checkbox',{name:/근거 \d+ 선택/});for(let i=0;i<3;i++)await checks.nth(i).check();
   await panel.getByRole('button',{name:'선택 근거로 인계 초안 만들기'}).click();await panel.getByRole('textbox',{name:'수동 메모',exact:true}).fill('수동 주장: 모두 성공했다');
   const preview=panel.getByRole('textbox',{name:'인계 묶음 미리보기'}),text=await preview.inputValue();assert(text.includes('성공 미확인')&&text.includes('전체 업무 검증 완료 아님')&&text.includes('도구 실패 기록'),'request/result/return distinctions');assert(text.includes('수동 주장: 모두 성공했다')&&text.includes('사용자 작성 · 관측 사실과 별도'),'manual separate');assert(!text.includes('EXCLUDED'),'raw content absent');
   await panel.getByRole('button',{name:'인계 복사',exact:true}).click();assert(await p.evaluate(()=>window.__copied)===text,'copy equals preview');
   const download=async name=>{const pending=p.waitForEvent('download');await panel.getByRole('button',{name,exact:true}).click();const item=await pending,stream=await item.createReadStream();let data='';for await(const chunk of stream)data+=chunk.toString();return data;};
   assert(await download('텍스트 내보내기')===text,'text export equals preview');const json=JSON.parse(await download('JSON 내보내기'));assert(json.evidence.length===3&&json.manual.notes==='수동 주장: 모두 성공했다','JSON scope');for(const e of json.evidence)assert(text.includes(`${e.seq}:${e.key}`)&&text.includes(e.sessionId),'provenance');
   await p.evaluate(()=>window.__copyFail=true);await panel.getByRole('button',{name:'인계 복사',exact:true}).click();await panel.getByText('자동 복사를 사용할 수 없습니다. 미리보기의 텍스트를 선택해 복사하세요.').waitFor();
   await panel.getByRole('combobox',{name:'조회 프로젝트',exact:true}).selectOption('empty');assert(await panel.getByRole('button',{name:'JSON 내보내기'}).isDisabled(),'changed filter blocks exports');
   p.once('dialog',dialog=>dialog.dismiss());await panel.getByRole('button',{name:'조회 적용',exact:true}).click();assert(await panel.getByRole('textbox',{name:'수동 메모',exact:true}).inputValue()==='수동 주장: 모두 성공했다','cancel preserves draft');
   await panel.getByRole('combobox',{name:'조회 프로젝트',exact:true}).selectOption('all');assert(await preview.inputValue()===text,'revert restores preview');
   if(mobile){await p.setViewportSize({width:740,height:390});await panel.getByRole('textbox',{name:'수동 메모',exact:true}).waitFor();assert(await preview.inputValue()===text,'landscape retains draft');await p.setViewportSize({width:390,height:844});}
   await panel.locator('.handoff-compose').scrollIntoViewIfNeeded();await p.screenshot({path:`output/playwright/history-${mobile?'mobile':'desktop'}.png`});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal overflow');
   p.once('dialog',dialog=>dialog.accept());await panel.getByRole('combobox',{name:'조회 프로젝트',exact:true}).selectOption('empty');await panel.getByRole('button',{name:'조회 적용',exact:true}).click();await panel.getByText('이번 구간에 조건과 일치하는 저장 근거가 없습니다. 전체 과거 기록이 없다는 뜻은 아닙니다.').waitFor();assert(await panel.locator('.handoff-compose').count()===0,'new query clears confirmed draft');
   await panel.getByLabel('조회 세션 ID',{exact:true}).fill('work:unsupported');await panel.getByRole('button',{name:'조회 적용',exact:true}).click();await panel.getByRole('alert').waitFor();assert(await panel.locator('.history-scope').count()===1,'failed query retains previous scope');
   results.push({mobile,firstPage:50,loaded:100,initialShown:10,localDisplayWindow:true,selected:3,copy:true,exports:true,editedDraftGuard:true,landscape:mobile});
  }finally{await context.close();}
 }
 assert(!errors.length,errors.join('\n'));return {passed:true,results,errors};
}
