import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {recordedSvgBytes} from '../scripts/normalize-mobile-svg-inputs.mjs';
const sha=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex');
test('isolated SVG materialization accepts only the exact recorded bytes or proven CRLF-to-LF equivalence',()=>{
 const lf=Buffer.from('<svg width="24">\n<path/>\n</svg>\n'),crlf=Buffer.from(lf.toString().replaceAll('\n','\r\n')),original=Buffer.from(crlf),expected=sha(lf);
 assert.equal(recordedSvgBytes(lf,expected).operation,'unchanged');const result=recordedSvgBytes(crlf,expected);assert.equal(result.operation,'crlf-to-recorded-lf');assert.deepEqual(result.bytes,lf);assert.equal(result.observedSha256,sha(original));assert.deepEqual(crlf,original);
 for(const changed of [Buffer.from(crlf.toString().replace('<path/>','<circle/>')),Buffer.from(lf.toString().replace('24','25')),Buffer.from('<svg>\r</svg>'),Buffer.from([255,13,10])])assert.throws(()=>recordedSvgBytes(changed,expected));
});
