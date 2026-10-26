const sharp=require('sharp');
const fs=require('fs');
const crypto=require('crypto');
const path=require('path');
const base=__dirname;
async function inspect(file){
 const input=path.join(base,file); const {data,info}=await sharp(input).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const {width:w,height:h}=info;const seen=new Uint8Array(w*h);const components=[]; const queue=new Int32Array(w*h);
 for(let at=0;at<w*h;at++){if(seen[at]||data[at*4+3]<64)continue;let head=0,tail=1;queue[0]=at;seen[at]=1;let minX=w,minY=h,maxX=0,maxY=0,count=0;
  while(head<tail){const p=queue[head++],x=p%w,y=Math.floor(p/w);count++;minX=Math.min(x,minX);maxX=Math.max(x,maxX);minY=Math.min(y,minY);maxY=Math.max(y,maxY);for(const n of [x>0?p-1:-1,x<w-1?p+1:-1,y>0?p-w:-1,y<h-1?p+w:-1])if(n>=0&&!seen[n]&&data[n*4+3]>=64){seen[n]=1;queue[tail++]=n;}}
  if(count>500)components.push({x:minX,y:minY,width:maxX-minX+1,height:maxY-minY+1,count,edgeMargin:Math.min(minX,minY,w-1-maxX,h-1-maxY)});
 }
 components.sort((a,b)=>a.y-b.y||a.x-b.x);let minGap=Infinity;for(let a=0;a<components.length;a++)for(let b=a+1;b<components.length;b++){const A=components[a],B=components[b],dx=Math.max(A.x-B.x-B.width,B.x-A.x-A.width,0),dy=Math.max(A.y-B.y-B.height,B.y-A.y-A.height,0);minGap=Math.min(minGap,Math.hypot(dx,dy));}
 return {file,width:w,height:h,alphaThreshold:64,bodyComponentCount:components.length,minBodyBoundsGap:minGap,minCanvasMargin:Math.min(...components.map(c=>c.edgeMargin)),sha256:crypto.createHash('sha256').update(fs.readFileSync(input)).digest('hex'),components};
}
Promise.all(fs.readdirSync(base).filter(f=>f.endsWith('.png')).map(inspect)).then(result=>{fs.writeFileSync(path.join(base,'inspection.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result.map(({components,...rest})=>rest),null,2));});
