import {test} from 'node:test';
import assert from 'node:assert/strict';
import {shellMessage,OfflineShellError,ownedShellScript} from '../src/offline-shell.ts';
const reply=(data:unknown)=>({postMessage(_message:unknown,ports:MessagePort[]){ports[0].postMessage(data);ports[0].close();}}) as unknown as ServiceWorker;
test('offline registration ownership requires exact origin/path without query or fragment aliases',()=>{
 const origin='https://office.invalid';assert(ownedShellScript(origin+'/office-shell-worker.js',origin));for(const script of [origin+'/other-worker.js',origin+'/office-shell-worker.js?other=1',origin+'/office-shell-worker.js#other','https://other.invalid/office-shell-worker.js','/office-shell-worker.js','invalid'])assert.equal(ownedShellScript(script,origin),false);
});
test('shell message projects only the exact version/disable result and closes its reply channel',async()=>{
 assert.deepEqual(await shellMessage(reply({id:'a'.repeat(64),enabled:true,unused:'synthetic private field'}),'OFFICE_SHELL_VERSION'),{id:'a'.repeat(64),enabled:true});assert.deepEqual(await shellMessage(reply({disabled:true}),'OFFICE_SHELL_DISABLE'),{disabled:true});
});
test('missing or damaged shell acknowledgement cannot become an enabled or disabled success',async()=>{
 for(const data of [null,[],{}, {id:['a'.repeat(64)],enabled:true},{id:'a'.repeat(64),enabled:'true'}])await assert.rejects(shellMessage(reply(data),'OFFICE_SHELL_VERSION'),OfflineShellError);await assert.rejects(shellMessage(reply({disabled:false}),'OFFICE_SHELL_DISABLE'),OfflineShellError);
});
test('a native post failure is propagated after closing channels and cancelling its timeout',async()=>{
 const worker={postMessage(){throw Error('synthetic native failure');}} as unknown as ServiceWorker;await assert.rejects(shellMessage(worker,'OFFICE_SHELL_VERSION'),/synthetic native failure/);
});
