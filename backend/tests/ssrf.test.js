import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';
import { checkUrl } from '../src/services/checkUrl.js';
import { isPublicAddress, parsePublicUrl, safeLookup } from '../src/utils/ssrf.js';

test('private, local and special addresses are blocked', () => {
  const blocked = [
    '127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254',
    '0.0.0.0', '100.64.0.1', '224.0.0.1', '255.255.255.255',
    '::1', '::', 'fe80::1', 'fc00::1', '::ffff:127.0.0.1', '64:ff9b::7f00:1', '2002:7f00:1::', '2001:db8::1',
  ];
  for (const ip of blocked) assert.equal(isPublicAddress(ip), false, ip);
});

test('public addresses are allowed', () => {
  for (const ip of ['8.8.8.8', '1.1.1.1', '172.32.0.1', '2606:4700:4700::1111']) {
    assert.equal(isPublicAddress(ip), true, ip);
  }
});

test('disguised internal URLs are rejected', () => {
  const urls = [
    'http://localhost', 'http://LOCALHOST.', 'http://app.localhost', 'http://127.1', 'http://2130706433',
    'http://0x7f.1', 'http://0177.0.0.1', 'http://[::1]', 'http://[::ffff:127.0.0.1]', 'http://db.internal',
    'ftp://example.com', 'file:///etc/passwd', 'http://user:pass@example.com', 'example.com', '',
  ];
  for (const url of urls) assert.throws(() => parsePublicUrl(url), undefined, url);
  assert.equal(parsePublicUrl('https://example.com/a?b=1').href, 'https://example.com/a?b=1');
});

test('a name that resolves to a private address is blocked at lookup', async () => {
  const error = await new Promise((resolve) => safeLookup('localhost', { all: true }, resolve));
  assert.equal(error.code, 'BLOCKED_ADDRESS');
});

test('checkUrl: content, status, timeout and redirect into the private network', async (t) => {
  let privateHits = 0;
  const server = http.createServer((req, res) => {
    if (req.url === '/ok') return res.end('hello world');
    if (req.url === '/error') return res.writeHead(500).end();
    if (req.url === '/redirect') return res.writeHead(302, { location: '/private' }).end();
    if (req.url === '/private') privateHits += 1;
    // '/slow' never answers
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const check = (path, options) => checkUrl(base + path, { trustedUrl: base + path, ...options });

  const good = await check('/ok', { expectedText: 'world' });
  assert.deepEqual([good.ok, good.statusCode, good.sizeBytes, good.contentMatch], [true, 200, 11, true]);

  assert.equal((await check('/ok', { expectedText: 'missing' })).ok, false);
  assert.equal((await check('/error')).statusCode, 500);
  assert.match((await check('/slow', { timeoutMs: 200 })).error, /within 0.2 seconds/);

  assert.match((await check('/redirect')).error, /not allowed/);
  assert.equal(privateHits, 0);
  assert.match((await checkUrl(`${base}/ok`)).error, /not allowed/); // no exemption
});
