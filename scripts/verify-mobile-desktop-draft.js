async page=>{
 const base='http://127.0.0.1:4334',checks=[],errors=[];
 const assert=(ok,message)=>{if(!ok)throw Error(message);};
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{const clear=CanvasRenderingContext2D.prototype.clearRect;CanvasRenderingContext2D.prototype.clearRect=function(...args){if(this.canvas.classList.contains('office-canvas'))this.canvas.dataset.probeClears=String(Number(this.canvas.dataset.probeClears||0)+1);return clear.apply(this,args);};});
 await page.request.get(`${base}/__mobile/scenario?name=reset`);await page.setViewportSize({width:1280,height:900});await page.goto(base);await page.locator('.app').waitFor();await page.waitForFunction(()=>Number(document.querySelector('.app canvas.office-canvas')?.dataset.probeClears)>0);
 await page.locator('.app').getByRole('button',{name:'작업 추가',exact:true}).click();await page.locator('.app').getByLabel('작업 제목',{exact:true}).fill('데스크톱 미저장 한글 초안');
 await page.setViewportSize({width:390,height:844});await page.locator('.mobile-office').waitFor();await page.waitForTimeout(200);
 const hiddenDraws=await page.locator('.app canvas.office-canvas').count()?await page.locator('.app canvas.office-canvas').getAttribute('data-probe-clears'):null;
 await page.waitForTimeout(650);if(hiddenDraws!==null)assert(await page.locator('.app canvas.office-canvas').getAttribute('data-probe-clears')===hiddenDraws,'hidden desktop still draws');
 await page.setViewportSize({width:1280,height:900});await page.locator('.app').waitFor();
 assert(await page.locator('.app').getByLabel('작업 제목',{exact:true}).count()===1,'desktop draft form lost across mobile boundary');assert(await page.locator('.app').getByLabel('작업 제목',{exact:true}).inputValue()==='데스크톱 미저장 한글 초안','desktop draft text lost');
 const snap=await page.request.get(`${base}/api/snapshot`).then(r=>r.json());assert(!snap.board.tasks.some(t=>t.title==='데스크톱 미저장 한글 초안'),'draft autosaved');assert(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(el=>el.id);return ids.length===new Set(ids).size;}),'duplicate IDs');
 const stats=await page.request.get(`${base}/__mobile/scenario?name=stats`).then(r=>r.json());assert(stats.clients===1,'duplicate SSE');
 await page.getByRole('button',{name:'생각·활동 상세 보기',exact:true}).click();assert(await page.locator('.app #thought-details').evaluate(el=>el===document.activeElement),'desktop focus regression');
 checks.push('Desktop Korean unsaved draft survives desktop→mobile→desktop without autosave','Hidden desktop canvas stops drawing','Unique IDs, desktop details focus and single SSE connection');assert(!errors.length,errors.join(';'));return {checks,errors,scope:'Built App with synthetic HTTP/SSE fixture; desktop-origin draft retention, no server draft persistence'};
}
