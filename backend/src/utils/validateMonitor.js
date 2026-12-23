import { HttpError } from './httpError.js';
import { parsePublicUrl } from './ssrf.js';

export const INTERVALS = [30, 60, 300, 900, 3600]; // seconds
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR'];

const asText = (value) => (typeof value === 'string' ? value.trim() : '');

export function validateUrl(value) {
  const text = asText(value);
  if (text.length > 2000) throw new HttpError(400, 'The URL is too long.', { url: 'The URL is too long.' });
  try {
    return parsePublicUrl(text).href;
  } catch (err) {
    throw new HttpError(400, err.message, { url: err.message });
  }
}

// `partial` is used for edits, where only the fields that were sent are checked.
export function validateMonitor(body, { partial = false } = {}) {
  const values = {};
  const fields = {};
  const has = (name) => !partial || body?.[name] !== undefined;

  if (has('name')) {
    values.name = asText(body?.name);
    if (values.name.length < 1 || values.name.length > 80) {
      fields.name = 'Name must be 1 to 80 characters.';
    }
  }
  if (has('url')) {
    try {
      values.url = validateUrl(body?.url);
    } catch (err) {
      fields.url = err.message;
    }
  }
  if (has('intervalSeconds')) {
    values.intervalSeconds = Number(body?.intervalSeconds);
    if (!INTERVALS.includes(values.intervalSeconds)) {
      fields.intervalSeconds = 'Choose one of the listed intervals.';
    }
  }
  if (body?.expectedText !== undefined) {
    values.expectedText = asText(body.expectedText);
    if (values.expectedText.length > 200) {
      fields.expectedText = 'Expected text can be at most 200 characters.';
    }
  }
  if (body?.responseLimitMs !== undefined) {
    values.responseLimitMs = Number(body.responseLimitMs);
    const { responseLimitMs: limit } = values;
    if (!Number.isInteger(limit) || limit < 50 || limit > 10_000) {
      fields.responseLimitMs = 'Enter a whole number from 50 to 10000.';
    }
  }
  if (body?.costPerMinute !== undefined) {
    const value = body.costPerMinute;
    // An empty field means "not set". At most two decimals, like money.
    const text = typeof value === 'number' ? String(value) : asText(value);
    values.costPerMinute = Number(text);
    const isAmount = value === '' || /^\d+(\.\d{1,2})?$/.test(text);
    if (!isAmount || values.costPerMinute > 1_000_000) {
      fields.costPerMinute = 'Enter an amount from 0 to 1000000, with at most 2 decimals.';
    }
  }
  if (body?.currency !== undefined) {
    if (CURRENCIES.includes(body.currency)) values.currency = body.currency;
    else fields.currency = 'Choose one of the listed currencies.';
  }
  if (body?.schemaCheck !== undefined) {
    if (typeof body.schemaCheck === 'boolean') values.schemaCheck = body.schemaCheck;
    else fields.schemaCheck = 'Watching JSON fields must be true or false.';
  }
  if (partial && body?.paused !== undefined) {
    if (typeof body.paused === 'boolean') values.paused = body.paused;
    else fields.paused = 'Paused must be true or false.';
  }

  if (Object.keys(fields).length > 0) {
    throw new HttpError(400, 'Please fix the highlighted fields.', fields);
  }
  return values;
}

export function validateMessage(value, maxLength = 500) {
  const message = asText(value);
  if (message.length < 1 || message.length > maxLength) {
    const text = `Write a message of 1 to ${maxLength} characters.`;
    throw new HttpError(400, text, { message: text });
  }
  return message;
}
