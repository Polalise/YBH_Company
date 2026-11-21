/* Generated production worker. Only fixed offline assets and exact build hashes may enter this cache. */
const BUILD=__OFFICE_SHELL_BUILD__,PREFIX='devspace-office-shell-v1-',CACHE=PREFIX+BUILD.id,MARKER=PREFIX+'active',MAX_BYTES=8*1024*1024,MAX_FILE=1024*1024;
let enabled=true,epoch=0,writes=Promise.resolve();const installation=new AbortController();
const fileFor=url=>{const u=new URL(url);return u.origin===self.location.origin&&!u.search&&!u.hash?BUILD.files.find(f=>f.path===u.pathname):undefined;};
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
async function verified(response,file,network=true){
 if(!file||response.status!==200||response.redirected||!response.headers.get('Content-Type')?.startsWith(file.type)||network&&(response.type!=='basic'||response.url!==new URL(file.path,self.location.origin).href)||!network&&response.headers.get('X-Office-Shell-Build')!==BUILD.id||!response.body)throw Error('static response boundary');
 if(!Number.isSafeInteger(file.bytes)||file.bytes<1||file.bytes>MAX_FILE)throw Error('static size bound');
 const reader=response.body.getReader(),bytes=new Uint8Array(file.bytes);let size=0;
 try{for(;;){const {value,done}=await reader.read();if(done)break;if(size+value.byteLength>file.bytes)throw Error('static size bound');bytes.set(value,size);size+=value.byteLength;}}finally{void reader.cancel().catch(()=>{});reader.releaseLock();}
 if(size!==file.bytes||await digest(bytes)!==file.sha256)throw Error('static version mismatch');
 // Cookies, authentication headers and response URLs are never persisted.
 return new Response(bytes,{headers:{'Content-Type':file.type,'X-Office-Shell-Build':BUILD.id}});
}
async function trim(cache){let size=BUILD.files.filter(f=>f.preload).reduce((n,f)=>n+f.bytes,0);const keys=await cache.keys();for(const request of keys.toReversed()){const f=fileFor(request.url);if(f?.preload)continue;if(!f||size+f.bytes>MAX_BYTES){await cache.delete(request);continue;}size+=f.bytes;}}
async function store(file,response,receipt){if(!enabled||receipt!==epoch||!await caches.has(CACHE))return;const cache=await caches.open(CACHE);if(!enabled||receipt!==epoch){await caches.delete(CACHE);return;}await cache.put(new URL(file.path,self.location.origin),response);await trim(cache);}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 let active='';if(await caches.has(MARKER)){const saved=await (await caches.open(MARKER)).match(new URL('/__office-shell-active',self.location.origin));if(saved){const reader=saved.body?.getReader(),part=await reader?.read();void reader?.cancel().catch(()=>{});if(part&&part.value?.byteLength===64)active=new TextDecoder().decode(part.value);}}
 for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==MARKER&&key!==PREFIX+active)await caches.delete(key);
 const stage=CACHE+'-staging';await caches.delete(stage);const cache=await caches.open(stage);
 try{for(const file of BUILD.files.filter(f=>f.preload)){const response=await fetch(new URL(file.path,self.location.origin),{cache:'reload',credentials:'same-origin',redirect:'error',signal:AbortSignal.any([installation.signal,AbortSignal.timeout(10000)])});const copy=await verified(response,file);if(!enabled)throw Error('installation disabled');await cache.put(new URL(file.path,self.location.origin),copy);}
  if(!enabled)throw Error('installation disabled');const final=await caches.open(CACHE);for(const request of await cache.keys())await final.put(request,await cache.match(request));await caches.delete(stage);await self.skipWaiting();
 }catch(error){await caches.delete(stage);await caches.delete(CACHE);throw error;}
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{if(!enabled||!await caches.has(CACHE))throw Error('missing shell version');const marker=await caches.open(MARKER);await marker.put(new URL('/__office-shell-active',self.location.origin),new Response(BUILD.id));for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE&&key!==MARKER)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('message',event=>{
 if(!event.source?.url||new URL(event.source.url).origin!==self.location.origin)return;const port=event.ports?.[0];
 if(event.data?.type==='OFFICE_SHELL_VERSION')event.waitUntil((async()=>{port?.postMessage({id:BUILD.id,enabled:enabled&&await caches.has(CACHE)});port?.close();})());
 if(event.data?.type==='OFFICE_SHELL_DISABLE')event.waitUntil((async()=>{enabled=false;epoch++;installation.abort();await writes.catch(()=>{});for(const key of await caches.keys())if(key.startsWith(PREFIX))await caches.delete(key);port?.postMessage({disabled:true});port?.close();})());
});
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);if(request.method!=='GET'||url.origin!==self.location.origin)return;
 // API/SSE/authentication and arbitrary HTML bypass the worker. A failed root
 // navigation gets only the fixed, byte-verified offline notice.
 if(request.mode==='navigate'&&url.pathname==='/'&&!url.search){event.respondWith((async()=>{try{return await fetch(request);}catch(error){if(!enabled||!await caches.has(CACHE))throw error;const cache=await caches.open(CACHE),file=fileFor(new URL('/offline.html',self.location.origin)),saved=await cache.match(new URL('/offline.html',self.location.origin));if(!saved)throw error;return verified(saved,file,false);}})());return;}
 const file=fileFor(request.url);if(!file)return;
 event.respondWith((async()=>{
  if(enabled&&await caches.has(CACHE)){const cache=await caches.open(CACHE),saved=await cache.match(request);if(saved)try{return await verified(saved,file,false);}catch{await cache.delete(request);}}
  const response=await fetch(request);if(!enabled||!await caches.has(CACHE))return response;const receipt=epoch,copy=await verified(response,file);
  writes=writes.catch(()=>{}).then(()=>store(file,copy.clone(),receipt));event.waitUntil(writes.catch(()=>{}));return copy;
 })());
});
