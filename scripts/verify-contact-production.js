// Read-only verification after the authorized main merge and operation restart.
async ownedPage=>{
 const context=await ownedPage.context().browser().newContext({viewport:{width:1600,height:1100},deviceScaleFactor:2}),page=await context.newPage();
 const errors=[],rooms=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  const response=await page.goto('http://127.0.0.1:4310');if(!response.ok())throw Error('Production HTTP '+response.status());
  const catalog=await(await page.request.get('http://127.0.0.1:4310/office-assets/full-v3/catalog.json')).json();
  if(catalog.assets.length!==347||catalog.assets.filter(a=>a.pose==='desk-back').length!==16||catalog.assets.filter(a=>a.pose==='reach-back').length!==16)throw Error('Old production asset catalog');
  await page.getByRole('checkbox',{name:'움직임 줄이기'}).check();
  const canvas=page.locator('canvas.office-canvas'),focus=page.getByRole('combobox',{name:'확대할 방'});
  for(const room of ['reading','editing','planning','searching','executing','review','testing','meeting','production','lounge','quota','input']){
   await focus.selectOption(room);await canvas.scrollIntoViewIfNeeded();await page.locator('.office-renderer[data-asset-status=ready]').waitFor();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   await canvas.screenshot({path:'output/playwright/contact-poses/operation-'+room+'.png'});rooms.push({room,actors:JSON.parse(await canvas.getAttribute('data-actors'))});
  }
  if(errors.length)throw Error(errors.join(';'));
  return{production:true,capturedAt:new Date().toISOString(),assetCount:catalog.assets.length,rooms,errors};
 }finally{await context.close();}
}
