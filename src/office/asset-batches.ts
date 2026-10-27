import type {AssetBatch,Sprite} from './assets.ts';
// One explicit load attempt: remember each failed key while allowing unrelated
// keys to complete. Cache failures as soon as they happen, even when another
// key in an older batch is still pending.
export class AssetBatches{
 private errors=new Map<string,string>();
 private pending=new Map<string,Promise<Sprite|undefined>>();
 constructor(private load:(key:string)=>Promise<Sprite>){}
 private request(key:string){
  if(this.errors.has(key))return;
  let request=this.pending.get(key);
  if(!request){request=Promise.resolve().then(()=>this.load(key)).catch(error=>{this.errors.set(key,error instanceof Error?error.message:'에셋 로딩 실패');return undefined;}).finally(()=>this.pending.delete(key));this.pending.set(key,request);}
  return request;
 }
 async batch(keys:string[]):Promise<AssetBatch>{
  const sprites=new Map<string,Sprite>();
  await Promise.all([...new Set(keys)].map(async key=>{const sprite=await this.request(key);if(sprite)sprites.set(key,sprite);}));
  // Keep the retry actionable across key/pose changes until a new attempt.
  return {sprites,errors:new Map(this.errors)};
 }
}
