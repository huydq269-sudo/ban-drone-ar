import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { request } from 'node:http';

function send(port, path, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, method }, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.setTimeout(2000, () => req.destroy(new Error('HTTP timeout')));
    req.end();
  });
}

test('static server serves modules and rejects traversal', { timeout: 5000 }, async t => {
  const child = spawn(process.execPath, ['server.mjs'], {
    env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const closed = once(child, 'exit');
      child.kill();
      await closed;
    }
  });
  const [line] = await once(child.stdout, 'data');
  const port = Number(line.toString().match(/127\.0\.0\.1:(\d+)/)?.[1]);
  assert.ok(port > 0);
  const module = await send(port, '/js/core/game.js');
  assert.equal(module.status, 200);
  assert.match(module.headers['content-type'], /javascript/);
  assert.match(module.body, /export function createGame/);
  assert.equal((await send(port, '/js/core/game.js', 'HEAD')).body, '');
  assert.equal((await send(port, '/%2e%2e/secret')).status, 403);
  assert.equal((await send(port, '/%2e%2e%5csecret')).status, 403);
  assert.equal((await send(port, '/missing-file-for-test')).status, 404);
  assert.equal((await send(port, '/package.json', 'POST')).status, 405);
});
