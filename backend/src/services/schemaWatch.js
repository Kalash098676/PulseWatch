import { ApiSchema } from '../models/ApiSchema.js';
import { createAlert } from './alerts.js';
import { diffSchemas, extractSchema, isBreaking } from './schemaDiff.js';

export const CHANGES_TO_ALERT = 3;

const describeChange = {
  missing: ({ path }) => `"${path}" is missing`,
  type: ({ path, expected, actual }) =>
    `"${path || 'the whole response'}" changed from ${expected.join('/')} to ${actual.join('/')}`,
  'not-json': () => 'the response is no longer JSON',
  'too-many-fields': () => 'the response has too many fields to compare',
};

function describeAll(changes) {
  const text = changes.slice(0, 3).map((change) => describeChange[change.kind](change)).join(', ');
  const more = changes.length > 3 ? ` and ${changes.length - 3} more` : '';
  return text.slice(0, 400) + more;
}

// Identifies a set of breaking changes, whatever the order of the types.
const keyOf = (changes) =>
  JSON.stringify(
    changes
      .filter(isBreaking)
      .map(({ kind, path, actual }) => [kind, path, actual.filter((type) => type !== 'null').sort()]),
  );

// Called after every successful check of a monitor that watches its fields.
// `json` is undefined when the response was not valid JSON.
export async function checkSchema(monitor, json) {
  const { fields, problem } = extractSchema(json);
  const saved = await ApiSchema.findOne({ monitor: monitor._id });

  if (!saved) {
    // The first usable response becomes the baseline.
    if (fields) {
      await ApiSchema.create({
        monitor: monitor._id, baseline: fields, latest: fields, checkedAt: new Date(),
      });
    }
    return;
  }

  const changes = problem
    ? [{ kind: problem, path: '', expected: [], actual: [] }]
    : diffSchemas(saved.baseline, fields);
  const breaking = changes.filter(isBreaking);

  // Optional fields come and go. Only the same change, seen several times in a
  // row, counts. Alerting exactly once at the limit avoids repeated alerts.
  const sameAsBefore = keyOf(changes) === keyOf(saved.changes);
  let streak = 0;
  if (breaking.length > 0) streak = sameAsBefore ? saved.streak + 1 : 1;

  saved.set({ latest: fields ?? [], changes, streak, checkedAt: new Date() });
  await saved.save();

  if (streak === CHANGES_TO_ALERT) {
    await createAlert(
      monitor, 'schema', `${monitor.name}: the API response changed. ${describeAll(breaking)}.`,
    );
  }
}

export function toSchemaJson(saved) {
  if (!saved) return { state: 'waiting', changes: [], fields: [] };

  let state = 'unchanged';
  if (saved.streak >= CHANGES_TO_ALERT) state = 'changed';
  else if (saved.streak > 0) state = 'checking';
  return {
    state,
    acceptedAt: saved.acceptedAt,
    checkedAt: saved.checkedAt,
    canAccept: saved.latest.length > 0 && saved.changes.length > 0,
    changes: saved.changes.map(({ kind, path, expected, actual }) => ({ kind, path, expected, actual })),
    fields: saved.baseline.map(({ path, types }) => ({ path, types })),
  };
}
