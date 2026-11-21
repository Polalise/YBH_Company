async page=>{
 const base=new URL(page.url()).origin;
 if(new URL(base).hostname!=='127.0.0.1'||['4310','4311'].includes(new URL(base).port))throw Error('Use an owned isolated fixture');
 const browser=page.context().browser(),contexts=[],errors=[],run=Date.now().toString(36);
 const assert=(value,message)=>{if(!value)throw Error(message);};
 const snapshot=()=>page.request.get(base+'/api/snapshot').then(r=>r.json());
 const before=await snapshot();
 try{
  const desktop=await browser.newContext({viewport:{width:1440,height:1000}});contexts.push(desktop);const pc=await desktop.newPage();pc.on('pageerror',e=>errors.push(e.message));await pc.goto(base);
  const panel=pc.getByRole('region',{name:'직원 프로필과 수동 프로젝트 노트',exact:true});await panel.locator('summary').first().click();await panel.getByRole('button',{name:'직원 등록',exact:true}).click();
  let form=panel.getByRole('form',{name:'직원 프로필 편집',exact:true});const name='U042 프로필 '+run;
  await form.getByLabel('직원 이름',{exact:true}).fill(name);await form.getByLabel('수동 역할',{exact:true}).fill('수동 자료 검토');
  await form.getByText('업무 원칙·약속·경험 기록',{exact:true}).click();
  await form.getByLabel('업무 원칙',{exact:true}).fill('근거를 먼저 확인합니다.');await form.getByLabel('약속',{exact:true}).fill('검증 전에 완료라고 하지 않습니다.');
  await form.getByLabel('프로필 경험',{exact:true}).fill('사용자가 확인한 검토 기록');await form.getByLabel('경험의 출처',{exact:true}).fill('합성 검증 문서 U042');await form.getByRole('button',{name:'수동 기록 저장',exact:true}).click();await form.waitFor({state:'detached'});
  const saved=(await snapshot()).directory.employees.find(e=>e.name===name);assert(saved?.profile?.version===1,'server profile v1');assert(saved.profile.basis==='user-reported'&&saved.source==='manual','manual source');
  const row=panel.locator('[data-employee-id="'+saved.id+'"]');await row.locator('summary').click();await row.getByText('사용자가 확인해 기록한 내용',{exact:false}).waitFor();
  await row.scrollIntoViewIfNeeded();await pc.screenshot({path:'output/playwright/u042-'+run+'-desktop.png'});
  const mobile=await browser.newContext({hasTouch:true,viewport:{width:390,height:844}});contexts.push(mobile);const phone=await mobile.newPage();phone.on('pageerror',e=>errors.push(e.message));await phone.goto(base);
  await phone.getByRole('navigation',{name:'모바일 화면',exact:true}).getByRole('button',{name:'직원',exact:true}).click();
  const mobilePanel=phone.getByRole('region',{name:'직원 프로필과 수동 프로젝트 노트',exact:true});await mobilePanel.locator('summary').first().click();
  const mobileRow=mobilePanel.locator('[data-employee-id="'+saved.id+'"]');await mobileRow.getByRole('button',{name:'프로필 수정',exact:true}).click();form=mobilePanel.getByRole('form',{name:'직원 프로필 편집',exact:true});
  await form.getByText('업무 원칙·약속·경험 기록',{exact:true}).click();assert(await form.getByLabel('약속',{exact:true}).inputValue()==='검증 전에 완료라고 하지 않습니다.','edit retains promises');
  await form.getByLabel('프로필 내용 구분',{exact:true}).selectOption('fictional');await form.getByLabel('프로필 경험',{exact:true}).fill('가상 경험 <script>표시만</script>');await form.getByLabel('경험의 출처',{exact:true}).fill('');
  await form.getByRole('button',{name:'수동 기록 저장',exact:true}).click();await form.waitFor({state:'detached'});await mobileRow.locator('summary').click();await mobileRow.getByText('가상 직원 설정',{exact:false}).waitFor();
  await row.getByText('가상 직원 설정',{exact:false}).waitFor();const current=await snapshot(),employee=current.directory.employees.find(e=>e.id===saved.id);
  assert(employee?.profile?.version===2&&employee.profile.basis==='fictional','shared profile v2');assert(JSON.stringify(current.sessions)===JSON.stringify(before.sessions),'observed sessions stay unchanged');
  assert(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'mobile overflow');await mobileRow.scrollIntoViewIfNeeded();await phone.screenshot({path:'output/playwright/u042-'+run+'-mobile.png'});
  const rejected=await page.request.post(base+'/api/directory',{headers:{Origin:base,'X-Office-Intent':'manual'},data:{type:'employee.save',generation:current.directory.generation,revision:current.directory.revision,data:{id:saved.id,name,role:'',species:'cat',profileBasis:'observed'}}});
  assert(rejected.status()===400,'observed source spoof rejected');assert(JSON.stringify((await snapshot()).directory)===JSON.stringify(current.directory),'rejection preserves stored directory');assert(!errors.length,errors.join('\n'));
  return {passed:true,run,desktop:true,mobile:true,persistentEmployeeId:saved.id,profileVersion:2,userReportedAndFictional:true,unchangedObservation:true,sourceSpoofRejected:true,errors};
 }finally{for(const context of contexts)await context.close();}
}
