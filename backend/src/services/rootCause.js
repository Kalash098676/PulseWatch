// Turns the technical details of a failed check into a likely cause. It is a
// hint: we only see the outside of the site, never what happened inside.

const DNS_CODES = ['ENOTFOUND', 'EAI_AGAIN', 'ENODATA', 'ESERVFAIL'];
const CONNECTION_CODES = ['ECONNREFUSED', 'ECONNRESET', 'EHOSTUNREACH', 'ENETUNREACH', 'EPIPE'];
// Node has many certificate errors. EPROTO means the TLS handshake failed.
const SSL_CODE = /^(CERT_|ERR_TLS_|ERR_SSL_|EPROTO$|UNABLE_TO_|DEPTH_ZERO_|SELF_SIGNED_|HOSTNAME_MISMATCH)/;

// The order matters: the first question that answers "yes" wins. It follows the
// steps of a request: find the address, connect, encrypt, answer, content.
export function classifyFailure({ code = '', timedOut = false, statusCode, contentMatch }) {
  if (DNS_CODES.includes(code)) return 'dns';
  if (timedOut || code === 'ETIMEDOUT') return 'timeout';
  if (CONNECTION_CODES.includes(code)) return 'connection';
  if (SSL_CODE.test(code)) return 'ssl';
  if (statusCode >= 500) return 'server-error';
  if (statusCode >= 400) return 'page-error';
  if (contentMatch === false) return 'wrong-content';
  return 'other';
}

const CAUSES = {
  dns: {
    label: 'DNS problem',
    meaning: 'The domain name could not be turned into an address.',
    advice: 'Check that the domain has not expired and that its DNS records are correct.',
  },
  timeout: {
    label: 'Timeout',
    meaning: 'The site did not finish answering in time.',
    advice: 'Look for an overloaded server, a slow database query or a firewall that drops requests.',
  },
  connection: {
    label: 'Connection problem',
    meaning: 'The server was found but refused or dropped the connection.',
    advice: 'Check that the web server program is running and listening on the right port.',
  },
  ssl: {
    label: 'SSL certificate problem',
    meaning: 'A secure connection could not be set up.',
    advice: 'Check that the certificate is still valid and was issued for this domain.',
  },
  'server-error': {
    label: 'Server error',
    meaning: 'The server answered, but reported a failure of its own.',
    advice: 'Read the server logs from this time and check your latest deployment.',
  },
  'page-error': {
    label: 'Page or access error',
    meaning: 'The server works, but it refused this page or could not find it.',
    advice: 'Check that the address is still right and that the page needs no login.',
  },
  'wrong-content': {
    label: 'Wrong content',
    meaning: 'The page loaded, but the expected text is missing.',
    advice: 'Open the page: it may show an error message, or its text was changed on purpose.',
  },
  other: {
    label: 'Unknown',
    meaning: 'The failure does not match a known pattern.',
    advice: 'Read the error message of the check for details.',
  },
};

export function toHint(type) {
  if (!type) return undefined;
  return { type, ...(CAUSES[type] ?? CAUSES.other) };
}

// For an incident: the most common cause of the checks that opened it. On a tie
// the newest check decides. `types` is ordered from newest to oldest.
export function mostCommonCause(types) {
  const counts = new Map();
  for (const type of types) counts.set(type, (counts.get(type) ?? 0) + 1);
  const [type, matching] = [...counts].reduce((best, next) => (next[1] > best[1] ? next : best));
  return { type, matching, of: types.length };
}
