async (ownedPage,options)=>{
 const {base,fixtureId,profiles,clock,saveUrl,capability}=options,browser=ownedPage.context().browser(),cases=[],errors=[],api=[];let fontMetrics;
 const marker=await ownedPage.request.get(base+'/__demo/identity',{maxRedirects:0}).then(r=>r.json());
 if(marker.id!==fixtureId||!marker.synthetic||marker.models||marker.database)throw Error('Synthetic fixture mismatch');
 const descriptors=[...options.rooms.map((room,index)=>({id:'desktop-'+room,profile:'desktop',index})),...[0,5,11].map(index=>({id:'mobile-'+options.rooms[index],profile:'mobile',index})),{id:'desktop-disconnected',profile:'desktop',index:0,disconnected:true},{id:'desktop-motion-200',profile:'desktop',index:1,motion:200},{id:'desktop-motion-800',profile:'desktop',index:1,motion:800},{id:'desktop-asset-error',profile:'desktop',index:0,assetError:true}];
 for(const descriptor of descriptors){const profile=profiles.find(p=>p.id===descriptor.profile),{id,width,height,...contextProfile}=profile,context=await browser.newContext({...contextProfile,viewport:{width,height},locale:'ko-KR',timezoneId:'UTC',reducedMotion:'reduce',serviceWorkers:'block'}),page=await context.newPage();
  page.on('pageerror',()=>errors.push('page-error'));page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))api.push('data-api-request');});
  let stage='load';try{
   await context.route('**/*',route=>{const url=new URL(route.request().url());return url.origin!==base||descriptor.assetError&&/\.(png|webp|avif)(?:$|\?)/i.test(url.pathname)?route.abort():route.continue();});
   await page.clock.install({time:new Date(Date.parse(clock)-3600000)});await page.goto(base+'/demo.html');
   if(descriptor.assetError){await page.locator('.office-renderer[data-asset-status=degraded]').waitFor();await page.getByRole('alert').first().waitFor();}else{await page.locator('.office-renderer[data-asset-status=ready]').waitFor();await page.getByRole('combobox',{name:'시연 장면',exact:true}).selectOption(String(descriptor.index));await page.locator('.office-renderer[data-asset-status=ready]').waitFor();await page.waitForFunction(n=>JSON.parse(document.querySelector('canvas.office-canvas')?.dataset.actors||'[]').length===n,descriptor.index===5?6:4);}
   stage='freeze';await page.locator('.demo-canvas-card').scrollIntoViewIfNeeded();await page.clock.pauseAt(new Date(clock));
   if(descriptor.disconnected)await page.getByRole('checkbox',{name:'합성 연결 끊김 표시',exact:true}).check({force:true});
   if(descriptor.motion)await page.getByRole('checkbox',{name:'움직임 줄이기',exact:true}).uncheck({force:true});
   stage='advance';await page.clock.runFor(descriptor.motion||64);
   const data=await page.evaluate(()=>{const canvas=document.querySelector('canvas.office-canvas');return {actors:JSON.parse(canvas?.dataset.actors||'[]'),overflow:document.documentElement.scrollWidth>innerWidth,notice:document.querySelector('.demo-canvas-card')?.textContent.includes('합성 시연')};});
   if(data.overflow||!data.notice||!descriptor.assetError&&data.actors.length!==(descriptor.index===5?6:4))throw Error('Synthetic visual boundary failed');
   if(!fontMetrics)fontMetrics=await page.evaluate(()=>['Segoe UI','Malgun Gothic','Arial'].map(font=>{const ctx=document.createElement('canvas').getContext('2d');ctx.font='16px "'+font+'"';return {font,widths:['YBH fixed 0123','합성 사무실 검토'].map(text=>ctx.measureText(text).width)};}));
   stage='screenshot';const clip=await page.locator('.demo-canvas-card').boundingBox();if(!clip)throw Error('Capture bounds unavailable');const bytes=await page.screenshot({clip,animations:'allow',caret:'hide',timeout:15000}),response=await ownedPage.request.post(saveUrl+'?name='+descriptor.id+'.png',{headers:{authorization:'Bearer '+capability,'content-type':'application/octet-stream'},data:bytes});if(!response.ok())throw Error('Capture output rejected');
   cases.push({id:descriptor.id,actors:data.actors.map(a=>({id:a.id,room:a.room,station:a.station,species:a.species,pose:a.pose,seated:a.seated})),passed:true});
  }catch{return {failed:true,caseId:descriptor.id,stage};}finally{await context.close();}
 }
 if(errors.length||api.length)throw Error('Unexpected page/data requests');
 return {browserVersion:browser.version(),cases,fontMetrics,apiRequests:api.length,pageErrors:errors.length};
}
