import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { Alert } from '../models/Alert.js';
import { User } from '../models/User.js';
import { emailAvailable, sendEmail } from './email.js';

const EMAILED_TYPES = ['down', 'recovered'];
const MAX_PER_DAY = 20; // a site that keeps failing must not fill the inbox
const DAY = 24 * 60 * 60 * 1000;

export const CODE_LIFETIME = 15 * 60 * 1000;
export const MAX_CODE_ATTEMPTS = 5;

export const createCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');

// Only this fingerprint is saved. The secret key is needed because a million
// possible codes could otherwise be tried quickly by someone with the database.
export const hashCode = (userId, code) =>
  crypto.createHmac('sha256', env.jwtSecret).update(`${userId}:${code}`).digest('hex');

export function writeAlertEmail(monitor, type, message, siteUrl) {
  // A name with a line break must not be able to add lines to the subject.
  const name = monitor.name.replace(/\s+/g, ' ');
  return {
    subject: type === 'down' ? `${name} is down` : `${name} has recovered`,
    text: [
      message,
      '',
      `Details: ${siteUrl}/monitors/${monitor._id}`,
      '',
      'You can turn these emails off on your PulseWatch dashboard.',
    ].join('\n'),
  };
}

async function emailAlert(monitor, type, message) {
  const user = await User.findById(monitor.user);
  if (!user?.emailAlerts) return;

  const today = await Alert.countDocuments({
    user: user._id,
    type: { $in: EMAILED_TYPES },
    createdAt: { $gte: new Date(Date.now() - DAY) },
  });
  if (today > MAX_PER_DAY) return;

  await sendEmail({ to: user.email, ...writeAlertEmail(monitor, type, message, env.siteUrl) });
}

// Not awaited by the caller: a slow or broken email service must never delay
// or stop the checks. The alert inside the app exists either way.
export function sendAlertEmail(monitor, type, message) {
  if (!emailAvailable || monitor.isDemo || !EMAILED_TYPES.includes(type)) return;
  emailAlert(monitor, type, message).catch((err) =>
    console.error(`Alert email was not sent: ${err.message}`),
  );
}
