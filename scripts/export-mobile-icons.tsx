import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Home,Users,ClipboardList,Clock3,MapPin,FileText,Wifi,WifiOff,Pause,Play,ZoomIn,ZoomOut,RotateCcw,ChevronRight,Check,TriangleAlert} from 'lucide-react';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {exportIconsToStaging} from './icon-export-staging.mjs';
const icons={home:Home,employees:Users,tasks:ClipboardList,history:Clock3,location:MapPin,file:FileText,connected:Wifi,disconnected:WifiOff,pause:Pause,play:Play,'zoom-in':ZoomIn,'zoom-out':ZoomOut,reset:RotateCcw,next:ChevronRight,check:Check,warning:TriangleAlert};
export function renderMobileIcon(name:keyof typeof icons){const Icon=icons[name];if(!Icon)throw Error('Unknown fixed icon');return Buffer.from(renderToStaticMarkup(React.createElement(Icon,{size:24,strokeWidth:1.8,'aria-hidden':true}))+'\n');}
export async function exportMobileIcons({root,sourceCommit='unknown'}:{root:string;sourceCommit?:string}){return exportIconsToStaging({root,sourceRoot:path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),renderIcon:(name:keyof typeof icons)=>renderMobileIcon(name),producer:'lucide-react',sourceCommit});}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const args=process.argv.slice(2);if(args[0]!=='--staging'||args[1]!=='--root'||!args[2]||![3,5].includes(args.length)||args.length===5&&args[3]!=='--source-commit')throw Error('Use --staging --root <existing-isolated-root> [--source-commit <SHA>]; fixed public output is disabled');const result=await exportMobileIcons({root:args[2],sourceCommit:args[4]});console.log(JSON.stringify(result));if(result.status!=='recorded')process.exitCode=1;}catch(error){const id=error&&typeof error==='object'&&'runId' in error?error.runId:undefined;if(typeof id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))console.error(JSON.stringify({error:'icon-export-finalization-failed',runDirectory:'output/icon-staging/run-'+id}));console.error('Icon export failed. Fixed public output is disabled. Use explicit staging; preserve any partial run and inspect its report.');process.exitCode=1;}
}
