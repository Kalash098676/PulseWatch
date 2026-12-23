import mongoose from 'mongoose';
import { HttpError } from './httpError.js';
import { EMAIL_PATTERN } from './validateAuth.js';

const asText = (value) => (typeof value === 'string' ? value.trim() : '');

// A visitor's problem report. Only the message is required.
export function validateReport(body) {
  const message = asText(body?.message);
  const monitorId = asText(body?.monitorId);
  const email = asText(body?.email);
  const fields = {};

  if (message.length < 1 || message.length > 300) {
    fields.message = 'Write a message of 1 to 300 characters.';
  }
  if (monitorId && !mongoose.isValidObjectId(monitorId)) {
    fields.monitorId = 'Choose one of the listed services.';
  }
  if (email && (email.length > 254 || !EMAIL_PATTERN.test(email))) {
    fields.email = 'Enter a valid email address, or leave this empty.';
  }

  if (Object.keys(fields).length > 0) {
    throw new HttpError(400, 'Please fix the highlighted fields.', fields);
  }
  return { message, monitorId, email };
}
