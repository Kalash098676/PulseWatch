import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';
import { checkUrl } from '../src/services/checkUrl.js';
import { classifyFailure, mostCommonCause, toHint } from '../src/services/rootCause.js';

test('each kind of failure gets its label', () => {
  const cases = [
    [{ code: 'ENOTFOUND' }, 'dns'],
    [{ timedOut: true }, 'timeout'],
    [{ code: 'ETIMEDOUT' }, 'timeout'],
    [{ code: 'ECONNREFUSED' }, 'connection'],
    [{ code: 'CERT_HAS_EXPIRED' }, 'ssl'],
    [{ code: 'ERR_TLS_CERT_ALTNAME_INVALID' }, 'ssl'],
    [{ code: 'DEPTH_ZERO_SELF_SIGNED_CERT' }, 'ssl'],
    [{ code: 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' }, 'ssl'],
    [{ statusCode: 503 }, 'server-error'],
    [{ statusCode: 404 }, 'page-error'],
    [{ statusCode: 200, contentMatch: false }, 'wrong-content'],
    [{ code: 'SOMETHING_NEW' }, 'other'],
    [{}, 'other'],
  ];
  for (const [failure, expected] of cases) assert.equal(classifyFailure(failure), expected);
});

test('a server error wins over the missing text on its error page', () => {
  assert.equal(classifyFailure({ statusCode: 500, contentMatch: false }), 'server-error');
});

test('every label has a full explanation, and unknown ones do not crash', () => {
  for (const type of ['dns', 'timeout', 'connection', 'ssl', 'server-error', 'page-error', 'wrong-content', 'other', 'new']) {
    const hint = toHint(type);
    assert.ok(hint.label && hint.meaning && hint.advice, type);
  }
  assert.equal(toHint(undefined), undefined);
});

test('an incident uses the most common cause, the newest on a tie', () => {
  assert.deepEqual(mostCommonCause(['timeout', 'dns', 'dns']), { type: 'dns', matching: 2, of: 3 });
  assert.deepEqual(mostCommonCause(['ssl', 'dns', 'timeout']), { type: 'ssl', matching: 1, of: 3 });
});

test('real requests are labelled', async (t) => {
  const server = http.createServer((req, res) => {
    if (req.url === '/500') res.writeHead(500).end();
    else if (req.url === '/reset') req.socket.destroy();
    else if (req.url === '/ok') res.end('hello');
    // '/slow' never answers
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(() => { server.closeAllConnections(); server.close(); });
  const cause = async (path, options) =>
    (await checkUrl(base + path, { trustedUrl: base + path, ...options })).causeType;

  assert.equal(await cause('/500'), 'server-error');
  assert.equal(await cause('/reset'), 'connection');
  assert.equal(await cause('/slow', { timeoutMs: 150 }), 'timeout');
  assert.equal(await cause('/ok', { expectedText: 'missing' }), 'wrong-content');
  assert.equal(await cause('/ok'), undefined);
});
