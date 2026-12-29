import {test, before, after} from 'node:test';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {server} from '../tools/serve.mjs';

let origin;
const app = server();
before(async () => {
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  origin = 'http://127.0.0.1:' + app.address().port;
});
after(() => app.close());
test('serve the app at the root and after an OAuth redirect', async () => {
  for (const path of ['/', '/?code=mock&state=test']) {
    const page = await fetch(origin + path);
    assert.equal(page.status, 200);
    assert.equal(await page.text(), readFileSync('dist/index.html', 'utf8'));
  }
});
test('each shipped asset is served byte for byte', async () => {
  for (const path of readdirSync('dist', {recursive:true})) {
    if (path === 'assets') continue;
    const response = await fetch(origin + '/' + path.replaceAll('\\','/'));
    assert.equal(response.status, 200, path);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), readFileSync('dist/' + path));
  }
});
test('seek using byte ranges and reject invalid ranges', async () => {
  const clip = '/assets/sample-0.mp3';
  const request = range => fetch(origin + clip, {headers: {range}});
  const part = await request('bytes=600-899');
  assert.equal(part.status, 206);
  assert.deepEqual(Buffer.from(await part.arrayBuffer()), readFileSync('dist' + clip).subarray(600,900));
  assert.equal((await request('bytes=999999999-')).status, 416);
});
test('keep repository files out of the public site', async () => {
  for (const name of ['.git/config','package.json','README.md','tools/serve.mjs','assets/%2e%2e%2fpackage.json']) {
    assert.equal((await fetch(origin + '/' + name)).status,404);
  }
});
