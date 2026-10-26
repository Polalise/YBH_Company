import fs from 'node:fs/promises';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Home,Users,ClipboardList,Clock3,MapPin,FileText,Wifi,WifiOff,Pause,Play,ZoomIn,ZoomOut,RotateCcw,ChevronRight,Check,TriangleAlert} from 'lucide-react';
const icons={home:Home,employees:Users,tasks:ClipboardList,history:Clock3,location:MapPin,file:FileText,connected:Wifi,disconnected:WifiOff,pause:Pause,play:Play,'zoom-in':ZoomIn,'zoom-out':ZoomOut,reset:RotateCcw,next:ChevronRight,check:Check,warning:TriangleAlert};
const folder='public/office-assets/mobile-v1/icons';await fs.mkdir(folder,{recursive:true});
for(const [name,Icon]of Object.entries(icons))await fs.writeFile(`${folder}/${name}.svg`,renderToStaticMarkup(<Icon size={24} strokeWidth={1.8} aria-hidden="true"/>)+'\n');
await fs.copyFile('node_modules/lucide-react/LICENSE',`${folder}/LICENSE.txt`);
console.log(`Exported ${Object.keys(icons).length} icons and license.`);
