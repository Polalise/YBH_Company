import type {ReactNode} from 'react';
import type {Session} from '../shared/contracts.ts';
import {boundedSessionRelations,type RelationEntry,type RelationOutlineNode,type RelationStop} from './session-relations.ts';
const stopText:Record<RelationStop,string>={'outside-view':'현재 보기 밖 · 이 가지 아래는 조회하지 않습니다.','unknown':'관계 미확인 · 이 가지 아래는 조회하지 않습니다.','depth-limit':'2단계 상한 · 아래 연결 일부를 생략했습니다.','node-limit':'50항목 상한 · 연결 일부를 생략했습니다.'};
type RenderEntry=(entry:RelationEntry,role:string)=>ReactNode;
function Branch({node,renderEntry}:{node:RelationOutlineNode;renderEntry:RenderEntry}){
 return <li className="relation-branch" data-relation-depth={node.depth}>{node.entry.state==='visible'&&node.entry.id?<span className="relation-edge" aria-hidden="true"/>:null}{renderEntry(node.entry,node.depth===1?'자식':'하위 2단계')}{node.stop?<p className="relation-stop">{stopText[node.stop]}</p>:null}{node.children.length?<details><summary>{node.entry.label} · {node.entry.id}의 관측 하위 {node.children.length}건 펼침/접기</summary><ul>{node.children.map((child,i)=><Branch key={child.entry.id||'unknown-'+i} node={child} renderEntry={renderEntry}/>)}</ul></details>:null}</li>;
}
export function SessionRelationOutline({sessionId,sessions,visibleIds,renderEntry}:{sessionId:string;sessions:readonly Session[];visibleIds:ReadonlySet<string>;renderEntry:RenderEntry}){
 const model=boundedSessionRelations(sessionId,sessions,visibleIds);
 return <div className="relation-outline"><h4>관측 하위 연결 · 2단계까지</h4><p>선택 세션은 기준점이며 실제 루트가 아닐 수 있습니다. 기준점 포함 {model.count}/50항목을 표시합니다.</p><p>꺾인 선은 현재 보이는 명확한 기록상 부모·자식 연결만 보조합니다. 목록 단계와 식별자로도 관계를 확인할 수 있습니다.</p>{model.nodes.length?<ul>{model.nodes.map((node,i)=><Branch key={node.entry.id||'unknown-'+i} node={node} renderEntry={renderEntry}/>)}</ul>:<p>현재 범위에 표시할 하위 연결이 없습니다. 전체 이력은 미확인입니다.</p>}{model.rootStop?<p className="relation-stop">{stopText[model.rootStop]}</p>:null}{model.limited?<p role="status">표시 상한으로 일부 연결을 생략했습니다. 전체 관계 수나 팀·수명·완료를 뜻하지 않습니다.</p>:null}</div>;
}
