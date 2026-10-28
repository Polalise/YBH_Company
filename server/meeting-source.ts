import path from 'node:path';
import {realpath,open} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {BoardError} from './board.ts';
const extensions=new Set(['.md','.txt','.ts','.tsx','.js','.jsx','.css','.html','.sql','.py','.rs','.go','.java']);
export async function meetingSource(root:string,relative:unknown){
 if(typeof relative!=='string'||!relative||relative.length>300||relative.includes('\\')||relative.includes(':')||path.isAbsolute(relative)||relative.split('/').some(s=>!s||s==='..'||s.startsWith('.')||['node_modules','config','vendor'].includes(s.toLowerCase()))||!extensions.has(path.extname(relative).toLowerCase()))throw new BoardError('worktree 안의 일반 텍스트 파일 상대 경로를 입력해 주세요. 숨김·설정·의존성 파일은 제외합니다.');
 const canonical=await realpath(path.resolve(root,relative));const inside=path.relative(root,canonical);
 if(!inside||inside.startsWith('..')||path.isAbsolute(inside)||inside.split(path.sep).some(s=>s.startsWith('.')||['config','node_modules','vendor'].includes(s.toLowerCase())))throw new BoardError('허용된 worktree 밖이나 제외된 파일은 검토할 수 없습니다.');
 const file=await open(canonical,'r');try{
  const stat=await file.stat();if(!stat.isFile()||stat.size<1||stat.size>32768)throw new BoardError('비어 있지 않은 32 KiB 이하 텍스트 파일만 검토합니다.');
  const buffer=Buffer.alloc(32769);const {bytesRead}=await file.read(buffer,0,32769,0);const body=buffer.subarray(0,bytesRead);
  const after=await file.stat();if(after.size!==stat.size||after.mtimeMs!==stat.mtimeMs||bytesRead!==stat.size)throw new BoardError('파일을 읽는 동안 내용이 바뀌었습니다. 다시 확인해 주세요.',409);
  if(bytesRead>32768||body.includes(0))throw new BoardError('텍스트 파일 크기와 형식을 확인해 주세요.');
  let text:string;try{text=new TextDecoder('utf-8',{fatal:true}).decode(body);}catch{throw new BoardError('UTF-8 텍스트 파일만 검토합니다.');}
  const lines=text.split('\n').length;if(lines>1500)throw new BoardError('첫 검토 범위는 최대 1500줄입니다.');
  return {text,bytes:body.length,lines,hash:createHash('sha256').update(body).digest('hex')};
 }finally{await file.close();}
}
