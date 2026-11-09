import {historyCallIdentity} from '../shared/history-call-identity.ts';
export {historyCallIdentity} from '../shared/history-call-identity.ts';
export function HistoryCallIdentity({value}:{value:unknown}){
  const id=historyCallIdentity(value);
  return <div className="history-call-identity"><p className="history-caption">도구 호출 ID: {id?<code style={{overflowWrap:'anywhere',whiteSpace:'normal'}}>{id}</code>:value===undefined?'미제공 · 호출 대응 미확인':'미확인 · 표시 형식을 확인하지 못해 원문 제외'}</p><p className="history-caption">같은 프로젝트·세션의 호출 식별자입니다. ID 일치만으로 승인·성공·업무 완료를 판단하지 않습니다.</p></div>;
}
