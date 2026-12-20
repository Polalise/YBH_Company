import type {AssetBatch,Sprite} from './assets.ts';
// One explicit load attempt: remember each failed key while allowing unrelated
// keys to complete. Cache failures as soon as they happen, even when another
// key in an older batch is still pending.
export class AssetBatches{
 private disposed=false;
 private errors=new Map<string,string>();
 private pending=new Map<string,Promise<Sprite|undefined>>();
 constructor(private load:(key:string)=>Promise<Sprite>){}
 dispose(){this.disposed=true;this.pending.clear();this.errors.clear();}
 private request(key:string){
  if(this.disposed||this.errors.size>=512)return;
  if(this.errors.has(key))return;
  let request=this.pending.get(key);
  if(!request){if(this.pending.size>=512){this.errors.set('__resource_limit__','동시 에셋 요청 상한');return;}request=Promise.resolve().then(()=>{if(this.disposed)throw Error('장면 수명 종료');return this.load(key);}).catch(error=>{if(!this.disposed)this.errors.set(key,error instanceof Error?error.message:'에셋 로딩 실패');return undefined;}).finally(()=>this.pending.delete(key));this.pending.set(key,request);}
  return request;
 }
 async batch(keys:string[]):Promise<AssetBatch>{
  if(this.disposed||keys.length>512)throw Error('장면 수명 또는 에셋 요청 상한');
  const sprites=new Map<string,Sprite>();
  await Promise.all([...new Set(keys)].map(async key=>{const sprite=await this.request(key);if(sprite)sprites.set(key,sprite);}));
  if(this.disposed)throw Error('장면 수명 종료');
  // Keep the retry actionable across key/pose changes until a new attempt.
  return {sprites,errors:new Map(this.errors)};
 }
}
