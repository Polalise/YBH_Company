// Playwright CLI run-code against isolated Vite 4316; no observation server or DB.
async page=>{
 const assert=(ok,message)=>{if(!ok)throw new Error(message);};
 const now=new Date().toISOString(),before=new Date(Date.now()-60000).toISOString(),old=new Date(Date.now()-120000).toISOString();
 const session={provider:'codex',id:'owner',projectId:'fixture',checkout:'F:/fixture',version:'fixture',phase:'active',activity:'reading',summary:'자료 확인',lastEventAt:now,lastObservedAt:now,activeTools:{},turnId:'current',turnStartedAt:before};
 const event=(seq,kind,text,at=now,turnId='current')=>({key:`progress-${seq}`,seq,sessionId:'owner',projectId:'fixture',occurredAt:at,observedAt:now,kind:'agent.progress',activity:'neutral',summary:'공개 요약',turnId,progress:{kind,text},evidence:{source:'rollout',file:'fixture.jsonl',lineOffset:seq*100,historical:seq===1}});
 let data={workspaceRoot:'F:/fixture',projects:[{id:'fixture',name:'검증 데이터',floor:1,color:'#336ab1',enabled:true,exists:true,root:'F:/fixture',sessionCount:1}],sessions:[session],events:[event(1,'reasoning-summary','이전 단계의 검증 방향입니다.',old,'previous'),event(2,'commentary','말풍선의 고정 좌표와 클릭 동작을 확인하고 있습니다. 이후 모바일 화면에서도 검증하겠습니다.')],lastSeq:2,observer:{status:'watching',mode:'rollout',files:0,parseErrors:0,unsupported:0,codexHome:'fixture',scope:'fixture'},board:{tasks:[],collaborations:[],revision:0}};
 await page.route('**/api/snapshot',route=>route.fulfill({json:data}));
 await page.addInitScript(()=>{window.EventSource=class extends EventTarget{constructor(){super();window.fixtureEvents=this;fetch('/api/snapshot').then(r=>r.json()).then(data=>this.dispatchEvent(new MessageEvent('snapshot',{data:JSON.stringify(data)})));}close(){}};});
 const update=async()=>{await page.evaluate(data=>window.fixtureEvents.dispatchEvent(new MessageEvent('snapshot',{data:JSON.stringify(data)})),data);await page.waitForTimeout(100);};
 await page.setViewportSize({width:1440,height:1000});await page.emulateMedia({reducedMotion:'reduce'});await page.goto('http://127.0.0.1:4316');await page.locator('.connection.connected').waitFor();
 await page.getByLabel('확대할 방').selectOption('reading');await page.waitForTimeout(300);
 const thought=page.locator('#thought-details');
 await page.getByRole('button',{name:'상세 패널 접기'}).click();await page.waitForTimeout(200);
 const canvas=page.locator('.office-canvas');const bubble=await canvas.evaluate(c=>JSON.parse(c.dataset.overlays).find(o=>o.id==='owner'&&o.kind==='status').rect);await canvas.click({position:{x:bubble.x+bubble.width/2,y:bubble.y+bubble.height/2}});
 assert(await thought.evaluate(e=>document.activeElement===e),'Bubble did not focus thought details');
 assert((await thought.innerText()).includes('고정 좌표'),'Public progress not shown');
 await thought.getByText('이전 요약 1개 보기').click();
 assert((await thought.innerText()).includes('보관된 세션 턴 ID와 다름'),'Different retained turn ID not labelled');assert((await thought.innerText()).includes('기록 복원'),'Restored summary not labelled');
 await page.locator('.inspector').screenshot({path:'output/playwright/thought-progress-desktop.png'});
 data.events=[event(3,'reasoning-summary','<img src=x onerror=alert(1)>\n'+('긴단어'.repeat(180)))];data.events[0].progress.limited=true;await update();
 assert(await thought.locator('img').count()===0,'Summary HTML executed');assert((await thought.innerText()).includes('앞부분만'),'Truncation not shown');
 await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'생각·활동 상세 보기'}).focus();await page.keyboard.press('Enter');assert(await thought.evaluate(e=>document.activeElement===e),'Keyboard did not focus summary');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile overflow');
 await thought.screenshot({path:'output/playwright/thought-progress-mobile.png'});
 data.observer.status='error';await update();assert((await thought.innerText()).includes('마지막 수신 기록'),'Lost connection not labelled');
 data.events=[];await update();assert((await thought.innerText()).includes('제공된 요약 없음'),'Empty state missing');
 data.sessions=[{...session,provider:'work'}];await update();assert((await thought.innerText()).includes('Work 대화 목록에서는'),'Unsupported provider not labelled');
 return {bubbleFocus:true,publicProgress:true,historyAndRetainedIdDifference:true,restoredLabel:true,plainText:true,truncation:true,mobileNoOverflow:true,keyboard:true,disconnected:true,empty:true,workUnsupported:true};
}
