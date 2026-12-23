import assert from 'node:assert/strict';
import dns from 'node:dns';
import net from 'node:net';
import { test } from 'node:test';
import { readCertificate, toCertificateJson, warningFor } from '../src/services/certificate.js';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 0, 1);
// A certificate with `left` days to go out of `lifetime` days.
const certificate = (left, lifetime = 365) => ({
  host: 'shop.com',
  validTo: new Date(NOW + left * DAY),
  validFrom: new Date(NOW + (left - lifetime) * DAY),
});
const monitor = { url: 'https://shop.com/start' };
const state = (saved, url = monitor.url) => toCertificateJson({ url }, saved, NOW).state;

test('warnings start at 30, 14 and 7 days', () => {
  const expected = [[31, undefined], [30, 30], [15, 30], [14, 14], [8, 14], [7, 7], [0, 7], [-1, undefined]];
  for (const [left, warning] of expected) {
    assert.equal(warningFor(certificate(left), NOW), warning, `${left} days`);
  }
});

test('short-lived certificates do not warn at every renewal', () => {
  assert.equal(warningFor(certificate(30, 90), NOW), 30);
  assert.equal(warningFor(certificate(20, 47), NOW), undefined);
  assert.equal(warningFor(certificate(14, 47), NOW), 14);
  assert.equal(warningFor(certificate(3, 6), NOW), undefined);
});

test('each situation has its own state', () => {
  assert.equal(state(certificate(100)), 'valid');
  assert.equal(state(certificate(10)), 'expiring');
  assert.equal(state(certificate(-0.5)), 'expired');
  assert.equal(state({ ...certificate(100), problem: 'self-signed' }), 'invalid');
  assert.equal(state({ host: 'shop.com', error: 'Connection refused.' }), 'unreadable');
  assert.equal(state(null), 'waiting');
  assert.equal(state(certificate(100), 'https://other.com'), 'waiting'); // the URL was changed
  assert.equal(state(null, 'http://shop.com'), 'not-https');
  assert.equal(toCertificateJson(monitor, certificate(10), NOW).daysLeft, 10);
});

test('SSRF: no connection to a private address, whether by name, IP or DNS', async (t) => {
  let connections = 0;
  const server = net.createServer((socket) => { connections += 1; socket.destroy(); });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const { port } = server.address();

  // A public-looking name whose DNS record points to this computer.
  t.mock.method(dns, 'lookup', (name, options, callback) =>
    callback(null, [{ address: '127.0.0.1', family: 4 }]));

  for (const host of ['localhost', '127.0.0.1', '2130706433', '[::1]', 'rebind.example.com']) {
    const { error } = await readCertificate(`https://${host}:${port}`);
    assert.match(error, /Private and internal addresses/, host);
  }
  assert.equal(connections, 0);
});
