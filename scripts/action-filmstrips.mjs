import fs from 'node:fs/promises';import sharp from 'sharp';
const out=process.argv[2]??'output/playwright/action-cycles';
for(const key of (await fs.readdir(out+'/frames')).filter(f=>f.endsWith('-0.png')).map(f=>f.slice(0,-6))){
 const meta=await sharp(out+'/frames/'+key+'-0.png').metadata(),layers=[];
 for(let i=0;i<6;i++){layers.push({input:await fs.readFile(out+'/frames/'+key+'-'+i+'.png'),left:i%3*meta.width,top:Math.floor(i/3)*(meta.height+30)});layers.push({input:Buffer.from(`<svg width="${meta.width}" height="30"><rect width="100%" height="100%" fill="white"/><text x="12" y="21" font-size="16">${key} · ${[.5,1.7,3.3,5.1,7.1,9.1][i]}s</text></svg>`),left:i%3*meta.width,top:Math.floor(i/3)*(meta.height+30)+meta.height});}
 await sharp({create:{width:meta.width*3,height:(meta.height+30)*2,channels:4,background:'#eef2f6'}}).composite(layers).png().toFile(out+'/filmstrip-'+key+'.png');
}
