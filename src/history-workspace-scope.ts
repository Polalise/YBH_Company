export interface HistoryScopeReceipt {workspace:string;generation:number}
const workspace=(v:unknown)=>typeof v==='string'&&v.length>0&&v.length<=4096&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v)?'workspace:'+v:undefined;
/** Observed opaque snapshot scope only, not host/auth/database attestation. Every transition or explicit memory clear fences old receipts, including A→B→A. */
export class HistoryScopeGuard {
 private key:string|undefined;private epoch=0;
 constructor(legacyComponent=false){this.key=legacyComponent?'component-local-history':undefined;}
 get version(){return this.epoch;}
 /** Forget retained page/response capabilities without inventing a new observed workspace. */
 invalidateReceipts(){this.epoch++;return this.epoch;}
 receive(value:unknown){const next=workspace(value);if(next===this.key)return false;this.key=next;this.epoch++;return true;}
 capture():HistoryScopeReceipt|undefined{return this.key?{workspace:this.key,generation:this.epoch}:undefined;}
 matches(value:unknown){if(!this.key||!value||typeof value!=='object'||Array.isArray(value))return false;const receipt=value as HistoryScopeReceipt;return receipt.workspace===this.key&&Number.isSafeInteger(receipt.generation)&&receipt.generation===this.epoch;}
}
