import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, mkdir, writeFile, utimes, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequestHandler, etagMatches } from '../server/http.ts';

async function serve(t: { after: (fn: () => Promise<void>) => void }) {
  const dist = await mkdtemp(path.join(tmpdir(), 'office-static-cache-'));
  await mkdir(path.join(dist, 'assets'));
  await mkdir(path.join(dist, 'office-assets', 'dir.d'), { recursive: true });
  await writeFile(path.join(dist, 'index.html'), '<html>office</html>');
  await writeFile(path.join(dist, 'assets', 'index-AbCd1234.js'), 'console.log(1)');
  await writeFile(path.join(dist, 'assets', 'short.js'), 'console.log(2)');
  await writeFile(path.join(dist, 'office-assets', 'a.png'), Buffer.from([137, 80, 78, 71]));
  await writeFile(path.join(dist, 'office-assets', 'catalog.json'), '{"assets":[]}');
  await writeFile(path.join(dist, 'office-assets', 'm.webp'), 'webp');
  await writeFile(path.join(dist, 'office-assets', 'f.bin'), 'bin');
  const server = http.createServer();
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;
  server.on('request', createRequestHandler({ port, distRoot: dist, snapshot: (() => { throw Error('unused'); }) as never, after: () => [], clients: new Set() }));
  t.after(async () => { server.closeAllConnections(); await new Promise(r => server.close(r)); await rm(dist, { recursive: true, force: true }); });
  const get = (p: string, headers: http.OutgoingHttpHeaders = {}, method = 'GET') => new Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }>((resolve, reject) => {
    const req = http.request({ hostname: '127.0.0.1', port, path: p, method, headers }, res => { const chunks: Buffer[] = []; res.on('data', c => chunks.push(c)); res.on('end', () => resolve({ status: res.statusCode!, headers: res.headers, body: Buffer.concat(chunks) })); });
    req.on('error', reject); req.end();
  });
  return { dist, get };
}

test('static responses carry specific image and JSON types', async t => {
  const { get } = await serve(t);
  assert.equal((await get('/office-assets/a.png')).headers['content-type'], 'image/png');
  assert.equal((await get('/office-assets/m.webp')).headers['content-type'], 'image/webp');
  assert.equal((await get('/office-assets/catalog.json')).headers['content-type'], 'application/json; charset=utf-8');
  assert.equal((await get('/office-assets/f.bin')).headers['content-type'], 'application/octet-stream');
});

test('weak ETag revalidation returns 304 with no body and keeps cache headers', async t => {
  const { get } = await serve(t);
  const first = await get('/office-assets/a.png');
  assert.equal(first.status, 200);
  assert.match(first.headers.etag!, /^W\/"\d+-\d+"$/);
  assert.equal(first.body.length, 4);
  for (const header of [first.headers.etag!, first.headers.etag!.slice(2), `"other", ${first.headers.etag}`, '*']) {
    const revalidated = await get('/office-assets/a.png', { 'If-None-Match': header });
    assert.equal(revalidated.status, 304, header);
    assert.equal(revalidated.body.length, 0);
    assert.equal(revalidated.headers.etag, first.headers.etag);
    assert.equal(revalidated.headers['cache-control'], 'no-cache');
  }
  assert.equal((await get('/office-assets/a.png', { 'If-None-Match': 'W/"1-1"' })).status, 200);
});

test('ETag changes when the file changes', async t => {
  const { dist, get } = await serve(t);
  const first = await get('/office-assets/a.png');
  const file = path.join(dist, 'office-assets', 'a.png');
  await writeFile(file, Buffer.from([137, 80, 78, 71, 1]));
  await utimes(file, new Date(), new Date(Date.now() + 5000));
  const changed = await get('/office-assets/a.png', { 'If-None-Match': first.headers.etag! });
  assert.equal(changed.status, 200);
  assert.notEqual(changed.headers.etag, first.headers.etag);
  assert.equal(changed.body.length, 5);
});

test('hashed bundles are immutable, everything else including the index fallback revalidates', async t => {
  const { get } = await serve(t);
  assert.equal((await get('/assets/index-AbCd1234.js')).headers['cache-control'], 'public, max-age=31536000, immutable');
  assert.equal((await get('/assets/short.js')).headers['cache-control'], 'no-cache');
  assert.equal((await get('/office-assets/a.png')).headers['cache-control'], 'no-cache');
  const extensionless = await get('/assets/a-12345678.b/c');
  assert.equal(extensionless.body.toString(), '<html>office</html>');
  assert.equal(extensionless.headers['cache-control'], 'no-cache');
  const fallback = await get('/some/route');
  assert.equal(fallback.status, 200);
  assert.equal(fallback.headers['cache-control'], 'no-cache');
  assert.equal(fallback.headers['content-type'], 'text/html; charset=utf-8');
  assert.equal(fallback.body.toString(), '<html>office</html>');
});

test('HEAD, traversal, missing files and directories keep their status codes', async t => {
  const { get } = await serve(t);
  const head = await get('/office-assets/a.png', {}, 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.body.length, 0);
  assert.ok(head.headers.etag);
  assert.equal((await get('/..%2f..%2fsecret.txt')).status, 403);
  const missing = await get('/office-assets/none.png');
  assert.equal(missing.status, 404);
  assert.equal(missing.body.toString(), 'Not found');
  assert.equal(missing.headers.etag, undefined);
  const directory = await get('/office-assets/dir.d');
  assert.equal(directory.status, 404);
  assert.equal(directory.headers.etag, undefined);
});

test('If-None-Match comparison is a weak list comparison', () => {
  const etag = 'W/"10-20"';
  assert.equal(etagMatches(undefined, etag), false);
  assert.equal(etagMatches('', etag), false);
  assert.equal(etagMatches('"10-20"', etag), true);
  assert.equal(etagMatches(' W/"9-9" , W/"10-20" ', etag), true);
  assert.equal(etagMatches(['"1"', 'W/"10-20"'], etag), true);
  assert.equal(etagMatches('*', etag), true);
  assert.equal(etagMatches('"10-21"', etag), false);
});
