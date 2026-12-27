import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {test} from 'node:test';
import {buildSync} from 'esbuild';
import {isValidElement,type ReactElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

const require=createRequire(import.meta.url);
const code=buildSync({entryPoints:['src/StaffPanel.tsx'],bundle:true,write:false,platform:'node',
 format:'cjs',packages:'external',loader:{'.css':'empty'}}).outputFiles[0].text;

test('직원별 연결 조회와 해제는 동명이인, 프로젝트, 관측 범위와 연결 초안을 구분한다',()=>{
 const employees=['a','ab'].map(id=>({id,name:'동명',role:'',species:'cat',source:'manual'}));
 const link=(sessionId:string,employeeId='a',projectId='p')=>({sessionId,employeeId,projectId,provider:'codex',source:'manual'});
 const directory={generation:'fixture',revision:1,employees,notes:[],links:[link('live'),link('old'),link('other','ab'),link('outside','a','q')]};
 const sessions=['live','old','draft'].map(id=>({id,projectId:'p',provider:id==='old'?'claude':'codex'}));
 // Keep hook state across renders while invoking the panel's own event handlers.
 const state:unknown[]=[];
 let index=0;
 function useState(initial:unknown){
  const i=index++;
  if(i===state.length)state.push(typeof initial==='function'?initial():initial);
  return [state[i],(value:unknown)=>{state[i]=value;}];
 }
 const hooks={...require('react'),useState,useEffect:()=>{},useRef:()=>({current:null})};
 const panel:any={};
 new Function('require','module',code)((name:string)=>name==='react'?hooks:require(name),panel);
 function render(){
  index=0;
  const root=panel.exports.StaffPanel({controller:{directory,canEdit:true},projects:[{id:'p',name:'P'}],sessions});
  const nodes:ReactElement<any>[]=[];
  function visit(node:unknown){
   if(Array.isArray(node))node.forEach(visit);
   if(isValidElement<any>(node)){nodes.push(node);visit(node.props.children);}
  }
  visit(root);
  return nodes;
 }
 const select=(label:string)=>render().find(n=>n.type==='select'&&n.props['aria-label']===label)!.props;
 const change=(label:string,value:string)=>select(label).onChange({target:{value}});
 const rows=()=>render().filter(n=>n.type==='li'&&!n.props['data-employee-id']).map(n=>renderToStaticMarkup(n));
 change('노트·연결 프로젝트','p');
 change('연결할 직원','ab');
 change('연결할 관측 세션','draft');
 const filters=render().filter(n=>n.type==='button'&&n.props.children==='연결 세션 보기');
 assert.equal(filters.length,2);
 filters[0].props.onClick();
 const filtered=rows();
 assert.equal(filtered.length,2);
 assert.match(filtered[0],/live/);
 assert.doesNotMatch(filtered[0],/현재 관측 목록 밖/);
 assert.match(filtered[1],/old.*현재 관측 목록 밖/);
 render().find(n=>n.type==='button'&&n.props.children==='직원 필터 해제')!.props.onClick();
 assert.equal(rows().length,3);
 assert.match(rows()[2],/other/);
 assert.equal(select('노트·연결 프로젝트').value,'p');
 assert.equal(select('연결할 직원').value,'ab');
 assert.equal(select('연결할 관측 세션').value,'draft');
});
