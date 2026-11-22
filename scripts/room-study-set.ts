/** Bounded explicit proposal data. Runtime defaults and historical snapshots stay distinct. */
const rooms=['reading','editing','input','planning','searching','executing','review','testing','meeting','production','lounge','quota'];
function requireValue(value:unknown):asserts value {if(!value)throw Error('Invalid explicit room study set');}
function plain(value:unknown):value is Record<string,unknown>{return !!value&&typeof value==='object'&&!Array.isArray(value)&&[Object.prototype,null].includes(Object.getPrototypeOf(value));}
function fields(value:unknown,allowed:string[],required:string[]):asserts value is Record<string,unknown>{requireValue(plain(value)&&Object.keys(value).every(k=>allowed.includes(k))&&required.every(k=>Object.hasOwn(value,k)));}
const text=(v:unknown)=>typeof v==='string'&&v.length>0&&v.length<=1000&&!/[\p{Cc}\p{Cf}]/u.test(v);
const id=(v:unknown)=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_/-]{0,120}$/.test(v)&&!v.split('/').includes('..');
const number=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=100;
function point(v:unknown){fields(v,['x','y'],['x','y']);requireValue(number(v.x)&&number(v.y));}
function safeTree(value:unknown,depth=0,budget={nodes:0}){
 requireValue(depth<=12&&++budget.nodes<=30000);
 if(value===null||typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value)||typeof value==='string'&&value.length<=2000)return;
 requireValue(Array.isArray(value)||plain(value));requireValue(Reflect.ownKeys(value).every(k=>typeof k==='string'));
 for(const [k,descriptor]of Object.entries(Object.getOwnPropertyDescriptors(value))){if(Array.isArray(value)&&k==='length')continue;requireValue(Object.hasOwn(descriptor,'value'));safeTree(descriptor.value,depth+1,budget);}
}
export function roomStudySet<T>(version:'v1'|'v2',value:T):T{
 requireValue(version==='v1'||version==='v2');safeTree(value);requireValue(JSON.stringify(value).length<=256*1024&&Array.isArray(value)&&value.length===12);
 for(const [index,study]of value.entries()){
  const common=['id','name','intent','size','items','notes'],extra=version==='v1'?['actors']:['obstacles','stations','entry'];fields(study,[...common,...extra],[...common,...extra]);
  requireValue(study.id===rooms[index]&&text(study.name)&&text(study.intent)&&text(study.notes)&&Array.isArray(study.size)&&study.size.length===2&&study.size.every(n=>number(n)&&n>0&&n<=50));
  requireValue(Array.isArray(study.items)&&study.items.length>0&&study.items.length<=80);
  for(const item of study.items){fields(item,['id','key','x','y','z','role','depth','dx','dy','support','scale','pivot','flip'],['key','x','y','role',...(version==='v2'?['id']:[])]);requireValue(id(item.key)&&text(item.role)&&number(item.x)&&number(item.y));for(const k of ['id','support'])if(Object.hasOwn(item,k))requireValue(id(item[k]));for(const k of ['z','depth','dx','dy','scale'])if(Object.hasOwn(item,k))requireValue(number(item[k])&&(k!=='scale'||(item[k] as number)>0));if(Object.hasOwn(item,'flip'))requireValue(typeof item.flip==='boolean');if(Object.hasOwn(item,'pivot'))requireValue(Array.isArray(item.pivot)&&item.pivot.length===2&&item.pivot.every(n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=8192));}
  if(version==='v1')requireValue(Array.isArray(study.actors)&&study.actors.length<=12&&study.actors.every(p=>Array.isArray(p)&&p.length===2&&p.every(number)));
  else{
   point(study.entry);requireValue(Array.isArray(study.obstacles)&&study.obstacles.length<=80&&Array.isArray(study.stations)&&study.stations.length>0&&study.stations.length<=16);
   for(const box of study.obstacles){fields(box,['id','x','y','width','height'],['id','x','y','width','height']);requireValue(id(box.id)&&['x','y','width','height'].every(k=>number(box[k]))&&(box.width as number)>0&&(box.height as number)>0);}
   for(const station of study.stations){fields(station,['id','label','at','approach','owner','pose','facing','dx','dy'],['id','label','at','approach','pose','facing']);requireValue(id(station.id)&&text(station.label)&&['type','read','sit','stand'].includes(station.pose as string)&&['se','sw','ne','nw'].includes(station.facing as string));point(station.at);point(station.approach);if(Object.hasOwn(station,'owner'))requireValue(id(station.owner));for(const k of ['dx','dy'])if(Object.hasOwn(station,k))requireValue(number(station[k]));}
  }
 }
 return structuredClone(value);
}

/** Existing v2 eager-load keys; shared with the capture selector without changing drawing. */
export function roomV2BatchKeys(studies:{items:{key:string}[]}[]){
 const existing=[...new Set(studies.flatMap(r=>r.items.map(p=>p.key)).filter(k=>!k.startsWith('study/')))];
 const characterKeys=['cat','rabbit'].flatMap(species=>['idle-front','idle-back','sit','sit-back','read-0','type-0'].map(p=>`characters/${species}/${p}-v3`));
 return [...existing,...characterKeys,'floor/oak-room-floor-v1','floor/wall-axis-ne-v1','floor/wall-axis-nw-v1'];
}
