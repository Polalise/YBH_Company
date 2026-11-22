import {build} from 'vite';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

// The trusted staging adapter supplies checked bytes; no fixed writes happen here.
export async function buildOfficeProposal(input:{root:string;html:string;runtimeFiles:Record<string,string>;inventory:unknown[];plan:unknown}){
 const built=await build({root:input.root,configFile:false,envFile:false,envDir:false,publicDir:false,logLevel:'silent',define:{'process.env.NODE_ENV':JSON.stringify('production')},build:{write:false,emptyOutDir:false,lib:{entry:path.join(input.root,'src/office-proposal.tsx'),name:'OfficeProposal',formats:['iife']},cssCodeSplit:false,minify:true}});
 const outputs=Array.isArray(built)?built.flatMap(b=>b.output):'output'in built?built.output:[];
 const js=outputs.filter(o=>o.type==='chunk').map(o=>o.type==='chunk'?o.code:'').join('\n'),css=outputs.filter(o=>o.type==='asset'&&o.fileName.endsWith('.css')).map(o=>o.type==='asset'?String(o.source):'').join('\n');
 if(!js||!css)throw Error('Proposal bundle incomplete');
 const contract=input.html.match(/<!-- THESIS:[\s\S]*?-->/)?.[0];if(!contract)throw Error('Proposal direction record missing');
 const page=(offline:boolean)=>Buffer.from(`<!doctype html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>사무실 구현 시안 · YBH WORKS</title><style>${css}</style></head><body><!-- Retained direction text; original approval and rights unverified. -->${contract}<div id="root"></div>${offline?`<script>window.__officeProposalFiles=${JSON.stringify(input.runtimeFiles).replace(/</g,'\\u003c')};</script>`:''}<script>${js.replace(/<\/script/gi,'<\\/script')}</script></body></html>`);
 const standalone=page(true),http=page(false);if(standalone.length>32*1024*1024||http.length>8*1024*1024)throw Error('Proposal bundle size refused');
 return {standalone,http,assets:Buffer.from(JSON.stringify({schema:'ybh-proposal-assets/v1',assetCount:input.inventory.length,originalGeneration:'unverified',rights:'unknown',assets:input.inventory},null,2)+'\n'),plan:Buffer.from(JSON.stringify(input.plan,null,2)+'\n')};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){console.error('Use the explicit proposal staging runner; fixed writes are disabled');process.exitCode=2;}
