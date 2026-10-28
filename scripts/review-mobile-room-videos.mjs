import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import sharp from 'sharp';
const root='output/playwright/mobile-rooms',keys=['shelf','rack','search','board','bench','monitor','coffee','typing','read','draw','meeting','lounge-seat','quota-seat'],times=[.5,1.7,3.3,5.1,7.1,9.1];
let ffmpeg=process.env.FFMPEG_PATH;
if(!ffmpeg&&process.env.LOCALAPPDATA){const base=path.join(process.env.LOCALAPPDATA,'ms-playwright');const dirs=(await fs.readdir(base)).filter(d=>d.startsWith('ffmpeg-')).sort((a,b)=>b.localeCompare(a,undefined,{numeric:true}));if(dirs.length)ffmpeg=path.join(base,dirs[0],'ffmpeg-win64.exe');}
ffmpeg??='ffmpeg';const report={decoder:'Native FFmpeg, actual encoded WebM frames; browser paused seek output was stale and is not evidence',clips:[],errors:[]};
await fs.mkdir(root+'/frames',{recursive:true});await fs.mkdir('docs/design/mobile-room-interactions/filmstrips',{recursive:true});
for(const key of keys){const hashes=[],layers=[];for(const [i,time]of times.entries()){
 const file=`${root}/frames/${key}-${i}.png`;
 execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-i',`${root}/clips/${key}.webm`,'-ss',String(time),'-frames:v','1','-update','1','-y',file],{windowsHide:true,stdio:['ignore','pipe','pipe']});
 const raw=await fs.readFile(file);hashes.push(crypto.createHash('sha256').update(raw).digest('hex'));
 layers.push({input:await sharp(raw).resize(340,310).png().toBuffer(),left:i%3*340,top:Math.floor(i/3)*338},{input:Buffer.from(`<svg width="340" height="28"><rect width="100%" height="100%" fill="#f7f5ee"/><text x="8" y="20" font-size="15">${key} · ${time}s</text></svg>`),left:i%3*340,top:Math.floor(i/3)*338+310});
 }
 if(!['meeting','lounge-seat','quota-seat'].includes(key)&&new Set(hashes).size<2)report.errors.push(key+' frozen decoded frames');
 await sharp({create:{width:1020,height:676,channels:4,background:'#f7f5ee'}}).composite(layers).png().toFile(`${root}/filmstrip-${key}.png`);
 await sharp(`${root}/filmstrip-${key}.png`).webp({quality:90}).toFile(`docs/design/mobile-room-interactions/filmstrips/${key}.webp`);
 report.clips.push({key,sampledSeconds:times,hashes,distinctFrames:new Set(hashes).size});
}
await fs.writeFile(root+'/video-decoding.json',JSON.stringify(report,null,2));console.log(JSON.stringify({clips:report.clips.length,errors:report.errors}));if(report.errors.length)process.exitCode=1;
