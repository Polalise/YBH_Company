// canvas.dataset writes invalidate style/DOM bookkeeping even when the string is unchanged, so write only on change.
export type DatasetTarget={dataset:Record<string,string|undefined>};
export function createDatasetWriter(target:DatasetTarget){
 const last=new Map<string,string>(),keys=new Map<string,readonly unknown[]>();
 return{
  /** Writes an already serialized value when it differs from the previous write. */
  put(name:string,value:string){if(last.get(name)===value)return false;last.set(name,value);target.dataset[name]=value;return true;},
  /** Serializes and writes only when a `key` entry changed; `make` is not called otherwise. Entries compare by identity (Object.is). */
  putKeyed(name:string,key:readonly unknown[],make:()=>string){const previous=keys.get(name);if(previous&&previous.length===key.length&&key.every((k,i)=>Object.is(k,previous[i])))return false;keys.set(name,key);const value=make();last.set(name,value);target.dataset[name]=value;return true;},
 };
}
