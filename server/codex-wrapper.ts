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
  if(node.kind===ts.SyntaxKind.NullKeyword)return null;
  if(node.kind===ts.SyntaxKind.TrueKeyword)return true;
  if(node.kind===ts.SyntaxKind.FalseKeyword)return false;
  if(ts.isArrayLiteralExpression(node))return node.elements.map(e=>literal(e,depth+1));
  if(ts.isObjectLiteralExpression(node)){
    let object:Record<string,unknown>=Object.create(null),unknownKeys=false;
    for(const prop of node.properties){
      // An unknown key can replace any earlier field. Later explicit assignments still count.
      if(ts.isSpreadAssignment(prop)||ts.isComputedPropertyName(prop.name)){
        object=Object.create(null);unknownKeys=true;continue;
      }
      if(!ts.isIdentifier(prop.name)&&!ts.isStringLiteral(prop.name))continue;
      const name=prop.name.text;if(['__proto__','constructor','prototype'].includes(name))continue;
      object[name]=ts.isPropertyAssignment(prop)?literal(prop.initializer,depth+1):undefined;
    }
    // An unresolved cmd may take precedence over the command alias in both classifiers.
    if(object.cmd===undefined&&(unknownKeys||Object.hasOwn(object,'cmd')))delete object.command;
    return object;
  }
}
export function wrapperActivity(code:unknown,checkout:string):{activity:Activity;detail?:WorkDetail}{
  const fallback={activity:'executing' as const};if(typeof code!=='string'||Buffer.byteLength(code)>WRAPPER_CODE_LIMIT)return fallback;
  let file:ts.SourceFile;try{file=ts.createSourceFile('observer-input.js',code,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);}catch{return fallback;}
  if((file as ts.SourceFile&{parseDiagnostics?:readonly ts.Diagnostic[]}).parseDiagnostics?.length)return fallback;
  // A syntactic tools call is only a requested purpose, never proof of execution.
  // Reject local bindings/reassignment before selecting a purpose, including later declarations.
  let unsafe=false,budget=0;
  const containsTools=(name:ts.Node,depth=0):boolean=>depth>=WRAPPER_DEPTH_LIMIT?true:ts.isIdentifier(name)?name.text==='tools':ts.isObjectBindingPattern(name)||ts.isArrayBindingPattern(name)?name.elements.some(e=>ts.isBindingElement(e)&&containsTools(e.name,depth+1)):false;
  // Assignment targets also include nested object/array destructuring, rest and defaults.
  // Inspect only the target; mentioning tools on the right does not itself rebind it.
  const assignedTools=(node:ts.Node,depth=0):boolean=>{
    if(depth>=WRAPPER_DEPTH_LIMIT)return true;
    if(ts.isIdentifier(node))return node.text==='tools';
    if(ts.isPropertyAccessExpression(node)||ts.isElementAccessExpression(node))return assignedTools(node.expression,depth+1);
    let found=false;ts.forEachChild(node,child=>{if(!found)found=assignedTools(child,depth+1);});return found;
  };
  const bindingScan=(node:ts.Node,depth=0)=>{
    if(unsafe||++budget>WRAPPER_NODE_LIMIT||depth>=WRAPPER_DEPTH_LIMIT){unsafe=true;return;}
    if((ts.isVariableDeclaration(node)||ts.isParameter(node)||ts.isFunctionDeclaration(node)||ts.isClassDeclaration(node)||ts.isImportClause(node)||ts.isImportSpecifier(node)||ts.isNamespaceImport(node))&&node.name&&containsTools(node.name)){unsafe=true;return;}
    if(ts.isBinaryExpression(node)&&node.operatorToken.kind>=ts.SyntaxKind.FirstAssignment&&node.operatorToken.kind<=ts.SyntaxKind.LastAssignment&&assignedTools(node.left)||(ts.isForOfStatement(node)||ts.isForInStatement(node))&&assignedTools(node.initializer)||ts.isDeleteExpression(node)&&assignedTools(node.expression)||(ts.isPrefixUnaryExpression(node)||ts.isPostfixUnaryExpression(node))&&[ts.SyntaxKind.PlusPlusToken,ts.SyntaxKind.MinusMinusToken].includes(node.operator)&&assignedTools(node.operand)){unsafe=true;return;}
    ts.forEachChild(node,child=>bindingScan(child,depth+1));
  };
  bindingScan(file);if(unsafe)return fallback;
  let found:{activity:Activity;detail?:WorkDetail}|undefined;
  let nodes=0,calls=0;
  const visit=(node:ts.Node,depth=0)=>{
    if(found||++nodes>WRAPPER_NODE_LIMIT||depth>=WRAPPER_DEPTH_LIMIT||calls>=WRAPPER_CALL_LIMIT||ts.isFunctionLike(node))return;
    // Branches, loops, exception paths and short-circuit expressions do not confirm a call.
    if(ts.isIfStatement(node)||ts.isConditionalExpression(node)||ts.isIterationStatement(node,false)||ts.isSwitchStatement(node)||ts.isTryStatement(node)||ts.isWithStatement(node)||ts.isBinaryExpression(node)&&[ts.SyntaxKind.AmpersandAmpersandToken,ts.SyntaxKind.BarBarToken,ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind))return;
    if(ts.isSourceFile(node)||ts.isBlock(node)){for(const statement of node.statements){if(ts.isThrowStatement(statement)||ts.isReturnStatement(statement)||ts.isBreakStatement(statement)||ts.isContinueStatement(statement))break;visit(statement,depth+1);}return;}
    if(ts.isCallExpression(node))calls++;
    if(ts.isCallExpression(node)&&ts.isPropertyAccessExpression(node.expression)&&ts.isIdentifier(node.expression.expression)&&node.expression.expression.text==='tools'){
      // Log-derived identifiers are bounded like safeTool(); an unbounded name made classify's regexes quadratic.
      if(node.questionDotToken||node.expression.questionDotToken||node.expression.name.text.length>100)return;
      const name=node.expression.name.text,input=node.arguments[0]?literal(node.arguments[0]):undefined;
      const a=input&&typeof input==='object'&&!Array.isArray(input)?input as Record<string,any>:{};
      const activity=classify(name,typeof a.cmd==='string'?a.cmd:typeof a.command==='string'?a.command:'');
      if(activity!=='neutral')found={activity,detail:/apply_patch$/.test(name)?patchTextDetail(input,checkout):toolDetail(name,a,checkout)};
    }
    if(!found)ts.forEachChild(node,child=>visit(child,depth+1));
  };
  visit(file);return found||fallback;
}
