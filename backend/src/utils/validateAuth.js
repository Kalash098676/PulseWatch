import { HttpError } from './httpError.js';

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Anything that is not a string becomes ''. This also blocks NoSQL injection,
// where an attacker sends an object such as { "$gt": "" } instead of text.
const asText = (value) => (typeof value === 'string' ? value : '');

function throwIfInvalid(fields) {
  if (Object.keys(fields).length > 0) {
    throw new HttpError(400, 'Please fix the highlighted fields.', fields);
  }
}

export function validateSignup(body) {
  const name = asText(body?.name).trim();
  const email = asText(body?.email).trim().toLowerCase();
  const password = asText(body?.password);
  const fields = {};

  if (name.length < 2 || name.length > 60) {
    fields.name = 'Name must be 2 to 60 characters.';
  }
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    fields.email = 'Enter a valid email address.';
  }
  if (password.length < 8) {
    fields.password = 'Password must be at least 8 characters.';
  } else if (Buffer.byteLength(password) > 72) {
    // bcrypt silently ignores everything after 72 bytes.
    fields.password = 'Password is too long (72 bytes maximum).';
  }

  throwIfInvalid(fields);
  return { name, email, password };
}

export function validateLogin(body) {
  const email = asText(body?.email).trim().toLowerCase();
  const password = asText(body?.password);
  const fields = {};

  if (!email) fields.email = 'Enter your email address.';
  if (!password) fields.password = 'Enter your password.';

  throwIfInvalid(fields);
  return { email, password };
}
