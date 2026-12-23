import { toHint } from './rootCause.js';

// Fills a fixed template with the facts of one incident. No AI: every sentence
// comes from saved data, so the report cannot claim anything that was not seen.
// It is made for sharing, so it leaves out the private downtime cost.

// 5400000 -> "1 h 30 min 0 s" without the empty parts: "1 h 30 min"
export function formatDuration(ms) {
  const seconds = Math.round(ms / 1000);
  const parts = [
    [Math.floor(seconds / 86400), 'd'],
    [Math.floor(seconds / 3600) % 24, 'h'],
    [Math.floor(seconds / 60) % 60, 'min'],
    [seconds % 60, 's'],
  ].filter(([amount]) => amount > 0);
  return parts.map(([amount, unit]) => `${amount} ${unit}`).join(' ') || '0 s';
}

const formatDate = (date, timeZone) =>
  date
    .toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'medium', timeZone })
    .replace(/\s/g, ' '); // Node puts a special space before AM and PM

export function isTimeZone(value) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return typeof value === 'string';
  } catch {
    return false;
  }
}

// Line breaks inside a text would break the list it is part of.
const oneLine = (text) => text.replace(/\s+/g, ' ').trim();

function describeCause(incident) {
  // The visitor's own words are private, so they are not quoted.
  if (incident.source === 'report') return ['A visitor reported this problem.'];

  const lines = [`What the checks saw: ${incident.cause}`];
  if (incident.hint?.type) {
    const { label, meaning } = toHint(incident.hint.type);
    lines.push(
      `Likely cause: ${label} (${incident.hint.matching} of ${incident.hint.of} failed checks). ${meaning}`,
      'The likely cause is a hint from outside the service, not a confirmed diagnosis.',
    );
  }
  return lines;
}

export function buildReport({ incident, monitor, timeZone, now }) {
  const date = (value) => formatDate(value, timeZone);
  // The first failed check comes before the moment the incident was opened.
  const start = incident.firstFailureAt ?? incident.startedAt;
  const end = incident.resolvedAt;
  const duration = formatDuration((end ?? now) - start);
  const problem = incident.source === 'report' ? 'had a reported problem' : 'was not working correctly';

  const summary = end
    ? `${monitor.name} ${problem} for ${duration}. The incident is resolved.`
    : `${monitor.name} ${problem} for ${duration} so far. The incident is still open.`;

  const facts = [
    `Service: ${monitor.name} (${monitor.url})`,
    `Start: ${date(start)}`,
    `End: ${end ? date(end) : 'still open'}`,
    `Duration: ${duration}${end ? '' : ' so far'}`,
  ];
  if (incident.downtimeMs != null) {
    facts.push(`Measured downtime: ${formatDuration(incident.downtimeMs)}${end ? '' : ' so far'}`);
  }

  const updates = incident.updates.map(
    ({ message, createdAt }) => `${date(createdAt)}: ${oneLine(message)}`,
  );

  const list = (lines) => lines.map((line) => `- ${line}`).join('\n');
  return [
    `# Incident report: ${monitor.name}`,
    `## Summary\n${summary}`,
    `## Facts\n${list(facts)}`,
    `## Cause\n${list(describeCause(incident))}`,
    `## Updates\n${updates.length > 0 ? list(updates) : 'No updates were posted.'}`,
    `Created by PulseWatch on ${date(new Date(now))}. All times are in the time zone ${timeZone}.`,
  ].join('\n\n');
}
