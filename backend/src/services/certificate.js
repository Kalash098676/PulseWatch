import net from 'node:net';
import tls from 'node:tls';
import { Certificate } from '../models/Certificate.js';
import { Monitor } from '../models/Monitor.js';
import { parsePublicUrl, safeLookup } from '../utils/ssrf.js';
import { createAlert } from './alerts.js';
import { FRIENDLY_ERRORS } from './checkUrl.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const TIMEOUT_MS = 10_000;
const WARN_DAYS = [7, 14, 30]; // smallest first, so the most urgent one wins

const isHttps = (monitor) => new URL(monitor.url).protocol === 'https:';
const friendly = (code) => FRIENDLY_ERRORS[code] ?? `Browsers may reject it (${code}).`;

// Connects, reads the certificate and hangs up. Never throws: a failure is
// returned as { error }. The address goes through the same SSRF rules as a
// normal check: the URL text first, then the exact IP being connected to.
export function readCertificate(address) {
  return new Promise((resolve) => {
    let url;
    try {
      url = parsePublicUrl(address);
    } catch (err) {
      resolve({ error: err.message });
      return;
    }

    const host = url.hostname.replace(/^\[|\]$/g, ''); // [::1] -> ::1
    const socket = tls.connect({
      host,
      port: Number(url.port) || 443,
      servername: net.isIP(host) ? undefined : host,
      lookup: safeLookup,
      // Expired certificates must be readable too. This is safe here because
      // nothing is sent over the connection. Real checks do verify it.
      rejectUnauthorized: false,
    });
    const finish = (result) => {
      clearTimeout(timer);
      socket.destroy();
      resolve(result);
    };
    const timer = setTimeout(() => finish({ error: 'No answer in time.' }), TIMEOUT_MS);

    socket.on('error', (err) => finish({ error: FRIENDLY_ERRORS[err.code] ?? err.message }));
    socket.on('secureConnect', () => {
      const { valid_from: from, valid_to: to, issuer } = socket.getPeerCertificate();
      if (!to) {
        finish({ error: 'The server sent no certificate.' });
        return;
      }
      finish({
        validFrom: new Date(from),
        validTo: new Date(to),
        issuer: String(issuer?.O ?? issuer?.CN ?? 'Unknown').slice(0, 100),
        problem: socket.authorized ? undefined : friendly(socket.authorizationError),
      });
    });
  });
}

export const daysLeft = (validTo, now) => Math.floor((validTo - now) / DAY);

// Which warning applies now: 30, 14, 7 or undefined. Some certificates live
// only days or weeks and are renewed late on purpose, so a warning longer than
// half of the lifetime is skipped. It would appear at every normal renewal.
export function warningFor({ validFrom, validTo }, now) {
  const left = daysLeft(validTo, now);
  if (left < 0) return undefined; // expired: the normal checks already fail
  const lifetime = (validTo - validFrom) / DAY;
  return WARN_DAYS.find((days) => left <= days && days * 2 <= lifetime);
}

function stateOf(certificate, now) {
  if (!certificate.validTo) return 'unreadable';
  if (certificate.validTo <= now) return 'expired';
  if (certificate.problem) return 'invalid';
  return warningFor(certificate, now) ? 'expiring' : 'valid';
}

// Called after every check, but it only connects when a new look is due: every
// 12 hours, or every hour while something is wrong, to notice a renewal soon.
export async function checkCertificate(monitor, now = Date.now()) {
  if (!isHttps(monitor)) return;
  const { host } = new URL(monitor.url);
  const found = await Certificate.findOne({ monitor: monitor._id });
  const saved = found?.host === host ? found : null; // the URL may have changed
  if (saved && saved.nextCheckAt > now) return;

  const reading = await readCertificate(monitor.url);
  if (!(await Monitor.exists({ _id: monitor._id }))) return; // deleted meanwhile

  // The site may just be down. Keep what we knew and try again in an hour.
  if (reading.error && saved?.validTo) {
    saved.nextCheckAt = new Date(now + HOUR);
    await saved.save();
    return;
  }

  const warning = reading.validTo && warningFor(reading, now);
  // A renewed certificate has a new end date and starts without warnings.
  const sameCertificate = saved?.validTo?.getTime() === reading.validTo?.getTime();
  const warnedDays = sameCertificate ? saved?.warnedDays : undefined;
  const isNewWarning = warning && (!warnedDays || warning < warnedDays);

  await Certificate.replaceOne(
    { monitor: monitor._id },
    {
      monitor: monitor._id,
      host,
      ...reading,
      warnedDays: isNewWarning ? warning : warnedDays,
      checkedAt: new Date(now),
      nextCheckAt: new Date(now + (stateOf(reading, now) === 'valid' ? 12 * HOUR : HOUR)),
    },
    { upsert: true },
  );

  if (isNewWarning) {
    const left = daysLeft(reading.validTo, now);
    const when = left === 0 ? 'in less than a day' : `in ${left} day${left === 1 ? '' : 's'}`;
    const date = reading.validTo.toLocaleDateString('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
    await createAlert(
      monitor, 'certificate', `${monitor.name}: the SSL certificate expires ${when}, on ${date}.`,
    );
  }
}

export function toCertificateJson(monitor, saved, now = Date.now()) {
  if (!isHttps(monitor)) return { state: 'not-https' };
  if (saved?.host !== new URL(monitor.url).host) return { state: 'waiting' };

  const { validFrom, validTo, issuer, problem, error, checkedAt } = saved;
  return {
    state: stateOf(saved, now),
    daysLeft: validTo && daysLeft(validTo, now),
    validFrom,
    validTo,
    issuer,
    problem,
    error,
    checkedAt,
  };
}
