import sharp from 'sharp';
export async function silhouettes(bytes,columns=4,expected=16){
 const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true}),w=info.width,h=info.height,seen=new Uint8Array(w*h),parts=[];
 for(let start=0;start<w*h;start++){
  if(seen[start]||data[start*4+3]<200)continue;
  const queue=[start];seen[start]=1;let l=w,t=h,r=0,b=0;
  for(let j=0;j<queue.length;j++){
   const k=queue[j],x=k%w,y=Math.floor(k/w);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
   for(const n of [k-1,k+1,k-w,k+w])if(n>=0&&n<w*h&&!seen[n]&&Math.abs(n%w-x)<=1&&data[n*4+3]>=200){seen[n]=1;queue.push(n);}
  }
  if(queue.length>1500)parts.push({left:Math.max(0,l-2),top:Math.max(0,t-2),width:Math.min(w,r+3)-Math.max(0,l-2),height:Math.min(h,b+3)-Math.max(0,t-2),area:queue.length});
 }
 const largest=parts.sort((a,b)=>b.area-a.area).slice(0,expected).sort((a,b)=>(a.top+a.height/2)-(b.top+b.height/2));
 if(largest.length!==expected)throw Error('Expected '+expected+' complete silhouettes, got '+largest.length);
 return Array.from({length:Math.ceil(expected/columns)},(_,row)=>largest.slice(row*columns,row*columns+columns).sort((a,b)=>a.left+a.width/2-b.left-b.width/2)).flat();
}
