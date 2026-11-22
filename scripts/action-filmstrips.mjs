import sharp from 'sharp';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export const ACTION_VIDEO_KEYS=Object.freeze(['shelf','rack','search','board','bench','monitor','coffee']);
export const ACTION_VIDEO_TIMES=Object.freeze([.5,1.7,3.3,5.1,7.1,9.1]);
const check=v=>{if(!v)throw Error('Action video image refused');};
/** Full PNG decode only; no filesystem, shell, media generation or arbitrary image paths. */
export async function decodeActionFrame(bytes){
 check(Buffer.isBuffer(bytes)&&bytes.length>24&&bytes.length<=8*1024*1024&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
 const {info}=await sharp(bytes,{limitInputPixels:4194304,failOn:'error'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 check(info.width>0&&info.width<=2048&&info.height>0&&info.height<=2048&&info.width*info.height<=4194304);return {width:info.width,height:info.height,fullDecode:true};
}
/** CSS locator screenshots enclose a potentially fractional DOM box; encoded media pixels are distinct. */
export function actionFrameGeometry(media,dimensions){
 check(media&&Number.isSafeInteger(media.width)&&media.width>0&&media.width<=2048&&Number.isSafeInteger(media.height)&&media.height>0&&media.height<=2048&&Array.isArray(dimensions)&&dimensions.length===6);
 const first=dimensions[0];check(first&&Number.isSafeInteger(first.width)&&Number.isSafeInteger(first.height)&&[first.width-media.width,first.height-media.height].every(n=>n===0||n===1)&&dimensions.every(d=>d.width===first.width&&d.height===first.height));
 return {mediaWidth:media.width,mediaHeight:media.height,pngWidth:first.width,pngHeight:first.height,outwardX:first.width-media.width,outwardY:first.height-media.height,scope:'native media versus CSS-scale locator outward pixel rounding; no resize/crop'};
}
/** Six explicitly selected frames, in original order; the old 3×2 layout and 30px captions remain. */
export async function actionFilmstrip(key,frames){
 check(ACTION_VIDEO_KEYS.includes(key)&&Array.isArray(frames)&&frames.length===6);const dimensions=await Promise.all(frames.map(decodeActionFrame)),{width,height}=dimensions[0];check(dimensions.every(m=>m.width===width&&m.height===height));
 const target={width:width*3,height:(height+30)*2};check(target.width*target.height<=16777216);const layers=[];
 for(let i=0;i<6;i++){const left=i%3*width,top=Math.floor(i/3)*(height+30);layers.push({input:frames[i],left,top},{input:Buffer.from(`<svg width="${width}" height="30"><rect width="100%" height="100%" fill="white"/><text x="12" y="21" font-size="16">${key} · ${ACTION_VIDEO_TIMES[i]}s</text></svg>`),left,top:top+height});}
 const png=await sharp({create:{...target,channels:4,background:'#eef2f6'}}).composite(layers).png().toBuffer();check(png.length<=16*1024*1024);
 const {info}=await sharp(png,{limitInputPixels:16777216,failOn:'error'}).raw().toBuffer({resolveWithObject:true});check(info.width===target.width&&info.height===target.height);return {png,...target,fullDecode:true};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){console.error('Use the explicit action video staging runner; default/path-based filmstrip writes are disabled');process.exitCode=1;}
