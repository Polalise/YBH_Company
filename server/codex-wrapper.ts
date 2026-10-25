import ts from 'typescript';
import type { Activity,WorkDetail } from '../shared/contracts.ts';
import { classify } from './normalize.ts';
import { patchTextDetail,toolDetail } from './work-detail.ts';

// Parse literal arguments only. Never evaluate scripts or copy script text into evidence.
export const WRAPPER_CODE_LIMIT=128*1024;
export const WRAPPER_NODE_LIMIT=10000;
export const WRAPPER_CALL_LIMIT=1000;
export const WRAPPER_DEPTH_LIMIT=64;
function literal(node:ts.Expression,depth=0):unknown {
  if(depth>=WRAPPER_DEPTH_LIMIT)return;
  if(ts.isStringLiteral(node)||ts.isNoSubstitutionTemplateLiteral(node))return node.text;
  if(ts.isNumericLiteral(node))return Number(node.text);
  if(node.kind===ts.SyntaxKind.TrueKeyword)return true;
  if(node.kind===ts.SyntaxKind.FalseKeyword)return false;
  if(ts.isArrayLiteralExpression(node))return node.elements.map(e=>literal(e,depth+1));
  if(ts.isObjectLiteralExpression(node)){
    const object:Record<string,unknown>=Object.create(null);
    for(const prop of node.properties){if(!ts.isPropertyAssignment(prop)||(!ts.isIdentifier(prop.name)&&!ts.isStringLiteral(prop.name)))continue;
      const name=prop.name.text;if(['__proto__','constructor','prototype'].includes(name))continue;object[name]=literal(prop.initializer,depth+1);
    }return object;
  }
}
export function wrapperActivity(code:unknown,checkout:string):{activity:Activity;detail?:WorkDetail}{
  const fallback={activity:'executing' as const};if(typeof code!=='string'||Buffer.byteLength(code)>WRAPPER_CODE_LIMIT)return fallback;
  let file:ts.SourceFile;try{file=ts.createSourceFile('observer-input.js',code,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);}catch{return fallback;}
  let found:{activity:Activity;detail?:WorkDetail}|undefined;
  let nodes=0,calls=0;
  const visit=(node:ts.Node,depth=0)=>{
    if(found||++nodes>WRAPPER_NODE_LIMIT||depth>=WRAPPER_DEPTH_LIMIT||calls>=WRAPPER_CALL_LIMIT||ts.isFunctionLike(node))return;
    if(ts.isCallExpression(node))calls++;
    if(ts.isCallExpression(node)&&ts.isPropertyAccessExpression(node.expression)&&ts.isIdentifier(node.expression.expression)&&node.expression.expression.text==='tools'){
      // Log-derived identifiers are bounded like safeTool(); an unbounded name made classify's regexes quadratic.
      const name=node.expression.name.text.slice(0,100),input=node.arguments[0]?literal(node.arguments[0]):undefined;
      const a=input&&typeof input==='object'&&!Array.isArray(input)?input as Record<string,any>:{};
      const activity=classify(name,typeof a.cmd==='string'?a.cmd:typeof a.command==='string'?a.command:'');
      if(activity!=='neutral')found={activity,detail:/apply_patch$/.test(name)?patchTextDetail(input,checkout):toolDetail(name,a,checkout)};
    }
    if(!found)ts.forEachChild(node,child=>visit(child,depth+1));
  };
  visit(file);return found||fallback;
}
