import {DOC_SEARCH_RESPONSE_BYTES} from '../shared/doc-search.ts';
/** Bound bytes before decode/parse; never render server error bodies. */
export async function readDocSearchJson(response:Response):Promise<unknown>{
 if(!response.ok||!response.body)throw Error('문서 검색 응답 미확인');const reader=response.body.getReader(),chunks:Uint8Array[]=[];let length=0;
 try{while(true){const part=await reader.read();if(part.done)break;length+=part.value.byteLength;if(length>DOC_SEARCH_RESPONSE_BYTES){await reader.cancel();throw Error('문서 검색 응답 크기 제한');}chunks.push(part.value);}const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}finally{reader.releaseLock();}
}
