import dns from 'node:dns';
import net from 'node:net';

// SSRF = Server-Side Request Forgery: tricking our server into opening an
// address that only it can reach, such as localhost or a cloud metadata page.

const blockedV4 = new net.BlockList();
for (const range of [
  '0.0.0.0/8', // "this" network
  '10.0.0.0/8', // private
  '100.64.0.0/10', // carrier networks
  '127.0.0.0/8', // localhost
  '169.254.0.0/16', // link-local, includes cloud metadata
  '172.16.0.0/12', // private
  '192.0.0.0/24', // reserved
  '192.0.2.0/24', // documentation
  '192.88.99.0/24', // old IPv6 relay
  '192.168.0.0/16', // private
  '198.18.0.0/15', // benchmarking
  '198.51.100.0/24', // documentation
  '203.0.113.0/24', // documentation
  '224.0.0.0/4', // multicast
  '240.0.0.0/4', // reserved and broadcast
]) {
  const [address, prefix] = range.split('/');
  blockedV4.addSubnet(address, Number(prefix), 'ipv4');
}

// For IPv6 only the public range is allowed, minus its special parts. Some of
// those can hide an IPv4 address inside, for example 2002:7f00:1:: = 127.0.0.1.
const publicV6 = new net.BlockList();
publicV6.addSubnet('2000::', 3, 'ipv6');
const specialV6 = new net.BlockList();
specialV6.addSubnet('2001::', 23, 'ipv6');
specialV6.addSubnet('2001:db8::', 32, 'ipv6');
specialV6.addSubnet('2002::', 16, 'ipv6');
specialV6.addSubnet('3fff::', 20, 'ipv6');

export function isPublicAddress(ip) {
  if (net.isIPv4(ip)) return !blockedV4.check(ip, 'ipv4');
  if (net.isIPv6(ip)) return publicV6.check(ip, 'ipv6') && !specialV6.check(ip, 'ipv6');
  return false;
}

export class BlockedAddressError extends Error {
  constructor() {
    super('Private and internal addresses are not allowed.');
    this.code = 'BLOCKED_ADDRESS';
  }
}

const INTERNAL_NAME = /(^|\.)(localhost|local|internal|intranet|lan|home\.arpa)$/;

// Checks everything visible in the URL text. Returns a URL object or throws.
export function parsePublicUrl(text) {
  let url;
  try {
    url = new URL(text);
  } catch {
    throw new Error('Enter a full URL, for example https://example.com');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('The URL must start with http:// or https://');
  }
  if (url.username || url.password) {
    throw new Error('The URL must not contain a username or password.');
  }

  // URL already turned tricks like http://2130706433 into http://127.0.0.1
  const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (INTERNAL_NAME.test(host) || (net.isIP(host) && !isPublicAddress(host))) {
    throw new BlockedAddressError();
  }
  return url;
}

// Given to http.request in place of the normal DNS lookup. The connection uses
// exactly the addresses checked here, so a domain cannot show a public address
// to our check and a private one to the connection (DNS rebinding).
export function safeLookup(hostname, options, callback) {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err);
    if (addresses.length === 0 || !addresses.every(({ address }) => isPublicAddress(address))) {
      return callback(new BlockedAddressError());
    }
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
}
