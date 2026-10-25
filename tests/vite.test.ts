import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

test('the actual development HMR listener binds only to IPv4 loopback',async t=>{
  const reservation=net.createServer();await new Promise<void>(resolve=>reservation.listen(0,'127.0.0.1',resolve));
  const port=(reservation.address() as net.AddressInfo).port;await new Promise<void>(resolve=>reservation.close(()=>resolve()));
  const listen=net.Server.prototype.listen,servers=new Set<net.Server>();
  t.mock.method(net.Server.prototype,'listen',function(this:net.Server,...args:any[]){servers.add(this);return Reflect.apply(listen,this,args);});
  const vite=await createServer({root:fileURLToPath(new URL('..',import.meta.url)),logLevel:'silent',server:{middlewareMode:true,hmr:{port}}});
  try{
    let address:net.AddressInfo|undefined;
    for(let attempt=0;attempt<100;attempt++){
      address=[...servers].map(server=>server.address()).find(a=>a&&typeof a!=='string'&&a.port===port) as net.AddressInfo|undefined;
      if(address)break;await new Promise(resolve=>setTimeout(resolve,10));
    }
    assert.ok(address,'the HMR socket really opened');assert.equal(address.address,'127.0.0.1');assert.equal(address.family,'IPv4');
  }finally{await vite.close();}
});
