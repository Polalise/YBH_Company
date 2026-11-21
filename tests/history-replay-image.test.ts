import {test} from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {encodeReplayGif,indexedPixels,imageFrameIndices,gifDelay,drawReplayFrame,REPLAY_IMAGE_LIMITS} from '../src/history-replay-image.ts';
import type {ReplayReport} from '../shared/history-workbench.ts';

test('image sampling is deterministic, bounded, and preserves first and last timeline positions',()=>{
 assert.deepEqual(imageFrameIndices(1),[0]);assert.deepEqual(imageFrameIndices(5),[0,1,2,3,4]);
 const values=imageFrameIndices(1001);assert.equal(values.length,32);assert.equal(values[0],0);assert.equal(values.at(-1),1000);assert.equal(new Set(values).size,32);
 for(const bad of [0,1002,-1,1.5,NaN])assert.throws(()=>imageFrameIndices(bad));
 assert.deepEqual([1,2,4,8].map(gifDelay),[100,50,25,13]);for(const bad of [0,3,100,NaN])assert.throws(()=>gifDelay(bad));
});

test('GIF is actually decodable with a fixed palette, bounded pages and exact per-frame delay',async()=>{
 const {width,height,bytes}=REPLAY_IMAGE_LIMITS,red=new Uint8Array(width*height).fill(224),blue=new Uint8Array(width*height).fill(3),gif=encodeReplayGif([red,blue],2);
 assert(gif.length<bytes);assert.equal(Buffer.from(gif.subarray(0,6)).toString(),'GIF89a');
 const metadata=await sharp(gif,{animated:true}).metadata();assert.equal(metadata.width,width);assert.equal(metadata.pageHeight,height);assert.equal(metadata.pages,2);assert.deepEqual(metadata.delay,[500,500]);
 const decoded=await sharp(gif,{animated:true}).removeAlpha().raw().toBuffer({resolveWithObject:true});assert.deepEqual([...decoded.data.subarray(0,3)],[255,0,0]);assert.deepEqual([...decoded.data.subarray(width*height*3,width*height*3+3)],[0,0,255]);
 const maximum=encodeReplayGif(Array(32).fill(red),1);assert(maximum.length<=bytes);const maxMeta=await sharp(maximum,{animated:true}).metadata();assert.equal(maxMeta.pages,32);assert.equal(maxMeta.delay?.reduce((a,b)=>a+b,0),32000);
 assert.throws(()=>encodeReplayGif([],1));assert.throws(()=>encodeReplayGif(Array(33).fill(red),1));assert.throws(()=>encodeReplayGif([new Uint8Array(2)],1));
});

test('pixel conversion uses only RGB332 and refuses arbitrary image dimensions',()=>{
 const rgba=new Uint8ClampedArray(640*360*4);rgba.set([255,0,0,255,0,255,0,255,0,0,255,255]);
 assert.deepEqual([...indexedPixels(rgba).subarray(0,3)],[224,28,3]);assert.throws(()=>indexedPixels(new Uint8ClampedArray(4)));
});

test('drawn images preserve period, full source version, input digest and partial meaning, and ignore raw extras',()=>{
 const lines:string[]=[],ctx={fillStyle:'',font:'',fillRect(){},measureText:(s:string)=>({width:s.length*5}),fillText:(s:string)=>lines.push(s)},canvas={width:0,height:0,getContext:()=>ctx};
 const frame={position:1,seq:1,eventKind:'turn.started',occurredAt:'2026-11-22T00:00:00.000Z',observedAt:'2026-11-22T00:00:00.000Z',originalHistorical:true,phase:'active',activity:'neutral',pendingToolCount:0,lastOutcome:'not-recorded',stage:'unknown'},report={version:1,sourceVersion:'a'.repeat(64),inputDigest:'b'.repeat(64),generatedAt:frame.occurredAt,projectId:'office',sessionId:'fixture',provider:'codex',from:frame.occurredAt,to:frame.occurredAt,recordCount:1,frames:[frame],partial:true,meaning:'partial',raw:'PRIVATE_RAW_CANARY'} as ReplayReport;
 drawReplayFrame(canvas as unknown as HTMLCanvasElement,report,frame,{index:0,count:2,fps:2});const text=lines.join('\n');assert.match(text,/a{64}/);assert.match(text,/b{64}/);assert.match(text,/요청 UTC.*2026-11-22/);assert.match(text,/부분 이력/);assert.match(text,/복원/);assert.match(text,/실제 사건 지연이 아님/);assert.doesNotMatch(text,/PRIVATE_RAW_CANARY/);assert.equal(canvas.width,640);assert.equal(canvas.height,360);
});
