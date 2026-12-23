import { env } from '../config/env.js';

// Brevo's HTTP API needs no extra package, and unlike SMTP it also works on
// hosts that block mail ports.
const API_URL = 'https://api.brevo.com/v3/smtp/email';
const TIMEOUT_MS = 10_000;

// Email is optional: without these two settings the app works as before.
export const emailAvailable = Boolean(env.emailApiKey && env.emailFrom);

export async function sendEmail({ to, subject, text }) {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'api-key': env.emailApiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: { name: 'PulseWatch', email: env.emailFrom },
      to: [{ email: to }],
      subject,
      textContent: text,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`The email service answered with status ${response.status}.`);
}
