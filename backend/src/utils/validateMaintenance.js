import { HttpError } from './httpError.js';

const MINUTE = 60 * 1000;
const MAX_MINUTES = 7 * 24 * 60;
const MAX_AHEAD = 365 * 24 * 60 * MINUTE;

// Accepts only the exact format the browser sends (UTC, ending in Z), so the
// time zone of the server can never change the meaning.
function parseDate(value) {
  const date = new Date(typeof value === 'string' ? value : NaN);
  return !Number.isNaN(date.getTime()) && date.toISOString() === value ? date : null;
}

// body: { startsAt (optional, empty = now), minutes, note (optional) }
export function validateMaintenance(body, now = Date.now()) {
  const fields = {};

  let start = now;
  if (body?.startsAt) {
    const date = parseDate(body.startsAt);
    // The form has no seconds, so "this minute" may be up to a minute ago.
    // Anything earlier is refused: it would erase real downtime afterwards.
    if (!date) fields.startsAt = 'Enter a valid date and time.';
    else if (date < now - MINUTE) fields.startsAt = 'The start cannot be in the past.';
    else if (date > now + MAX_AHEAD) fields.startsAt = 'The start can be at most one year ahead.';
    else start = Math.max(date.getTime(), now);
  }

  const minutes = body?.minutes;
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > MAX_MINUTES) {
    fields.minutes = 'Choose a duration from 5 minutes to 7 days.';
  }

  const note = typeof body?.note === 'string' ? body.note.trim() : '';
  if (note.length > 200) fields.note = 'The note can be at most 200 characters.';

  if (Object.keys(fields).length > 0) {
    throw new HttpError(400, 'Please fix the highlighted fields.', fields);
  }
  return { startsAt: new Date(start), endsAt: new Date(start + minutes * MINUTE), note };
}
