import test from 'node:test';
import assert from 'node:assert/strict';
import {AssetBatches} from '../src/office/asset-batches.ts';
import type {Sprite} from '../src/office/assets.ts';
const sprite=(key:string)=>({asset:{key}} as Sprite);
test('a failed key stays actionable without blocking unrelated healthy keys or automatic key churn retries',async()=>{
 const calls:string[]=[],batches=new AssetBatches(async key=>{calls.push(key);if(key==='broken')throw Error('404');return sprite(key);});
 assert.equal((await batches.batch(['broken'])).errors.get('broken'),'404');
 const healthy=await batches.batch(['fox']);assert.equal(healthy.sprites.get('fox')?.asset.key,'fox');assert.equal(healthy.errors.get('broken'),'404');
 await batches.batch(['broken','fox']);await batches.batch(['broken']);assert.equal(calls.filter(k=>k==='broken').length,1);
});
test('a failed key is remembered before a slow old batch completes, and overlapping healthy requests are shared',async()=>{
 let release!:()=>void;const gate=new Promise<void>(resolve=>release=resolve),calls:string[]=[];
 const batches=new AssetBatches(async key=>{calls.push(key);if(key==='broken')throw Error('404');if(key==='slow')await gate;return sprite(key);});
 const old=batches.batch(['broken','slow','slow']);await new Promise(resolve=>setImmediate(resolve));
 const next=batches.batch(['broken','slow','fox']);await new Promise(resolve=>setImmediate(resolve));assert.equal(calls.filter(k=>k==='broken').length,1);assert.equal(calls.filter(k=>k==='slow').length,1);assert.ok(calls.includes('fox'));
 release();for(const batch of await Promise.all([old,next]))assert.equal(batch.errors.get('broken'),'404');
});
test('an explicit new attempt can retry recovered keys without old failure state leaking into it',async()=>{
 let failing=true,calls=0;const load=async(key:string)=>{calls++;if(failing)throw Error('offline');return sprite(key);};
 const previous=new AssetBatches(load);await previous.batch(['cat']);failing=false;
 assert.equal((await previous.batch(['cat'])).sprites.size,0);
 const retried=await new AssetBatches(load).batch(['cat']);assert.equal(retried.sprites.size,1);assert.equal(retried.errors.size,0);assert.equal(calls,2);
});

test('disposed batch ignores late failures and refuses new requests, with bounded batch and pending keys',async()=>{
 let release!:()=>void,calls=0;const gate=new Promise<void>(r=>{release=r;}),batches=new AssetBatches(async key=>{calls++;await gate;return sprite(key);});const old=batches.batch(['slow']);await new Promise(r=>setImmediate(r));batches.dispose();const rejected=assert.rejects(old,/수명/);release();await rejected;await assert.rejects(batches.batch(['new']),/수명/);assert.equal(calls,1);
 const bounded=new AssetBatches(async key=>sprite(key));await assert.rejects(bounded.batch(Array.from({length:513},(_,i)=>'key'+i)),/상한/);
});
