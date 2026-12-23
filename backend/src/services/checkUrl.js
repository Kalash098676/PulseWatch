import http from 'node:http';
import https from 'node:https';
import { parsePublicUrl, safeLookup } from '../utils/ssrf.js';
import { classifyFailure } from './rootCause.js';

const TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 5;
const MAX_BODY_BYTES = 2 * 1024 * 1024; // stop reading very large pages at 2 MB

export const FRIENDLY_ERRORS = {
  ENOTFOUND: 'Domain name not found.',
  EAI_AGAIN: 'Domain name lookup failed.',
  ECONNREFUSED: 'Connection refused.',
  ECONNRESET: 'Connection closed by the server.',
  CERT_HAS_EXPIRED: 'The security certificate has expired.',
  DEPTH_ZERO_SELF_SIGNED_CERT: 'The security certificate is self-signed.',
  UNABLE_TO_VERIFY_LEAF_SIGNATURE: 'The security certificate chain is incomplete.',
  ERR_TLS_CERT_ALTNAME_INVALID: 'The security certificate is for another domain.',
};

function openRequest(url, lookup, signal) {
  const client = url.protocol === 'https:' ? https : http;
  return new Promise((resolve, reject) => {
    client
      .get(url, {
        lookup,
        signal,
        agent: false, // a new connection each time keeps timings comparable
        headers: { 'User-Agent': 'PulseWatch/1.0', 'Accept-Encoding': 'identity' },
      })
      .on('response', resolve)
      .on('error', reject);
  });
}

// undefined when the text is not valid JSON. (null is valid JSON.)
function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

async function readBody(response) {
  const chunks = [];
  let size = 0;
  for await (const chunk of response) {
    chunks.push(chunk);
    size += chunk.length;
    if (size >= MAX_BODY_BYTES) break;
  }
  return { size, text: Buffer.concat(chunks).toString('utf8') };
}

// Opens a URL once and reports what happened. It never throws: a failure is a
// normal result with ok: false. `trustedUrl` is used only by the built-in demo
// and exempts that single exact address from the SSRF rules. `readJson` adds the
// parsed response as `json`.
export async function checkUrl(
  address,
  { expectedText = '', trustedUrl, readJson = false, timeoutMs = TIMEOUT_MS } = {},
) {
  const signal = AbortSignal.timeout(timeoutMs);
  const started = performance.now();
  const elapsed = () => Math.round(performance.now() - started);

  try {
    let next = address;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      // Every redirect target goes through the same checks as the first URL.
      const trusted = next === trustedUrl;
      const url = trusted ? new URL(next) : parsePublicUrl(next);
      const response = await openRequest(url, trusted ? undefined : safeLookup, signal);

      const { statusCode, headers } = response;
      if ([301, 302, 303, 307, 308].includes(statusCode) && headers.location) {
        response.destroy();
        next = new URL(headers.location, url).href;
        continue;
      }

      const body = await readBody(response);
      const contentMatch = expectedText ? body.text.includes(expectedText) : undefined;
      let error;
      if (statusCode >= 400) error = `Server answered with status ${statusCode}.`;
      else if (contentMatch === false) error = 'The expected text is missing from the page.';

      return {
        ok: !error,
        statusCode,
        responseTimeMs: elapsed(),
        sizeBytes: body.size,
        contentMatch,
        error,
        causeType: error && classifyFailure({ statusCode, contentMatch }),
        ...(readJson && { json: parseJson(body.text) }),
      };
    }
    throw new Error(`More than ${MAX_REDIRECTS} redirects.`);
  } catch (err) {
    const timedOut = signal.aborted;
    return {
      ok: false,
      responseTimeMs: elapsed(),
      error: timedOut
        ? `No complete answer within ${timeoutMs / 1000} seconds.`
        : FRIENDLY_ERRORS[err.code] || err.message || 'The request failed.',
      causeType: classifyFailure({ code: err.code, timedOut }),
    };
  }
}
