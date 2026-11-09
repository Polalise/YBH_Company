import {test} from 'node:test';import assert from 'node:assert/strict';import {createElement} from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import {ErrorBoundary,ErrorFallback} from '../src/ErrorBoundary.tsx';import {isChunkLoadError,stateFromError,initialErrorBoundaryState} from '../src/error-boundary-state.ts';
const noop=()=>{};
test('chunk load errors are recognized across browsers',()=>{
  for(const message of ['Failed to fetch dynamically imported module: http://x/a.js','error loading dynamically imported module','Importing a module script failed.','Loading chunk 12 failed.','Unable to preload CSS for /a.css'])assert.equal(isChunkLoadError(new TypeError(message)),true,message);
  assert.equal(isChunkLoadError({name:'ChunkLoadError'}),true);
  for(const v of [new Error('boom'),null,undefined,'Failed to fetch dynamically imported module',42])assert.equal(isChunkLoadError(v),false);
});
test('getDerivedStateFromError marks failure and chunk kind',()=>{
  assert.deepEqual(initialErrorBoundaryState,{failed:false,chunk:false});
  assert.deepEqual(ErrorBoundary.getDerivedStateFromError(new Error('x')),{failed:true,chunk:false});
  assert.deepEqual(ErrorBoundary.getDerivedStateFromError(new TypeError('Failed to fetch dynamically imported module: u')),{failed:true,chunk:true});
  assert.deepEqual(stateFromError(undefined),{failed:true,chunk:false});
});
test('fallback is an alert with Korean guidance, retry button only for render errors',()=>{
  const html=renderToStaticMarkup(createElement(ErrorFallback,{label:'사무실 화면',chunk:false,onRetry:noop,onReload:noop}));
  assert.match(html,/role="alert"/);assert.match(html,/사무실 화면/);assert.match(html,/다시 시도/);assert.doesNotMatch(html,/새로고침<\/button>/);assert.match(html,/type="button"/);
});
test('chunk fallback offers only reload and never leaks error text',()=>{
  const html=renderToStaticMarkup(createElement(ErrorFallback,{chunk:true,onRetry:noop,onReload:noop}));
  assert.match(html,/새로고침<\/button>/);assert.doesNotMatch(html,/다시 시도/);assert.doesNotMatch(html,/F:\\|https?:|\.js|\bat /);
});
test('boundary renders children when healthy',()=>{
  assert.match(renderToStaticMarkup(createElement(ErrorBoundary,null,createElement('p',null,'정상'))),/<p>정상<\/p>/);
});
