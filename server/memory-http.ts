import type {IncomingMessage,ServerResponse} from 'node:http';
import type {Directory} from '../shared/directory.ts';
import {memoryDirectoryFor} from '../shared/memory-read.ts';
import {createBroadcast,createRequestHandler,type RequestHandlerOptions} from './http.ts';

type MemoryHttpOptions=Omit<RequestHandlerOptions,'clients'|'editDirectory'>&{
 editDirectory?:(input:unknown)=>Directory;
};

export function createMemoryHttp(options:MemoryHttpOptions){
 function view(kind:'operator'|'remote'){
  const clients=new Set<ServerResponse>();
  const project=(directory:Directory)=>memoryDirectoryFor(directory,{kind});
  const snapshot=()=>{
   const current=options.snapshot();
   return current.directory?{...current,directory:project(current.directory)}:current;
  };
  const {directory,editDirectory}=options;
  return {
   clients,
   handle:createRequestHandler({...options,clients,snapshot,directory:directory&&(()=>project(directory())),
    editDirectory:editDirectory&&(input=>project(editDirectory(input)))}),
   broadcast:createBroadcast(snapshot,clients),
  };
 }
 const operator=view('operator'),remote=view('remote');
 return {
  handle(req:IncomingMessage,res:ServerResponse){
   // The loopback-only origin still checks Host and Origin. Existing gateways construct
   // their own upstream requests without browser context or the explicit local CLI header.
   const local=req.headers['sec-fetch-site']==='same-origin'||req.headers['x-office-memory-view']==='operator';
   return (local?operator:remote).handle(req,res);
  },
  broadcast(force=false){operator.broadcast(force);remote.broadcast(force);},
  closeClients(){for(const clients of [operator.clients,remote.clients])for(const client of clients)client.end();},
 };
}
