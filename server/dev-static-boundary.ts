import path from 'node:path';
import {lstat,realpath} from 'node:fs/promises';
import {staticRequestPath} from '../shared/static-request-boundary.mjs';
import type {Plugin} from 'vite';

const html=new Set(['index.html','demo.html','layout-editor.html','asset-lab.html','design-proof.html','mobile-proof.html','office-proposal.html']);
const within=(root:string,file:string)=>{const r=path.relative(root,file);return r===''||(!r.startsWith('..'+path.sep)&&r!=='..'&&!path.isAbsolute(r));};
// Every untrusted component is inspected without following aliases. Missing paths
// may fall through to Vite's SPA response, but an existing alias never may.
export async function unaliasedStaticPath(root:string,file:string):Promise<boolean>{
  if(!within(root,file))return false;
  const parts=path.relative(root,file).split(path.sep).filter(Boolean);if(parts.length>64)return false;
  let current=root;
  for(const part of parts){current=path.join(current,part);try{const info=await lstat(current);if(info.isSymbolicLink())return false;}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return true;return false;}}
  return true;
}
export function createDevStaticGuard(rootInput:string,publicInput:string|false){
  const roots=realpath(rootInput).then(root=>({root,publicRoot:publicInput?path.resolve(publicInput):undefined})).catch(()=>undefined);
  return async(raw:string):Promise<boolean>=>{
    const pathname=staticRequestPath(raw);if(pathname===null)return false;
    const selected=await roots;if(!selected)return false;
    const {root,publicRoot}=selected;
    if(pathname==='/@vite/client'||pathname==='/@react-refresh')return true;
    let relative=pathname.slice(1),file:string;
    if(pathname.startsWith('/@fs/')){
      const absolute=process.platform==='win32'?pathname.slice(5):'/'+pathname.slice(5);if(!path.isAbsolute(absolute)||absolute.startsWith('//')||absolute.startsWith('\\\\'))return false;
      file=path.resolve(absolute);if(!within(root,file))return false;relative=path.relative(root,file).split(path.sep).join('/');
      if(staticRequestPath('/'+relative)===null)return false;
    }else file=path.resolve(root,relative);
    if(!within(root,file)||!await unaliasedStaticPath(root,file))return false;
    // Public assets have precedence in Vite. Inspect their path even when a
    // same-named source module would otherwise be allowed.
    if(publicRoot){
      if(!within(root,publicRoot)||!await unaliasedStaticPath(root,publicRoot))return false;
      const asset=path.resolve(publicRoot,pathname.slice(1));
      if(!within(publicRoot,asset)||!await unaliasedStaticPath(publicRoot,asset))return false;
      try{if((await lstat(asset)).isFile())return true;}catch{/* no public asset */}
    }
    return relative===''||html.has(relative)||/^(?:src|shared|node_modules)\//.test(relative)||relative==='scripts/room-studies-v2-layout.ts';
  };
}
// Also protects the standalone local design Vite entry, not just Office HTTP.
export function devStaticBoundaryPlugin():Plugin{return {name:'office-private-static-boundary',configureServer(server){
  const guard=createDevStaticGuard(server.config.root,server.config.publicDir);
  server.middlewares.use((req,res,next)=>{void guard(req.url??'').then(allowed=>{
    if(allowed)next();else res.writeHead(403,{'Cache-Control':'no-store'}).end();
  }).catch(()=>res.writeHead(403,{'Cache-Control':'no-store'}).end());});
}};}
