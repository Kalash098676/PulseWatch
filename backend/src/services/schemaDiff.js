// Turns JSON into a list of fields and compares two such lists.
// Pure functions: no database, no network.

const MAX_FIELDS = 500;
const MAX_DEPTH = 10;
const MAX_LIST_ITEMS = 100; // enough to learn what the items look like

function typeOf(value) {
  if (value === null) return 'null';
  return Array.isArray(value) ? 'array' : typeof value;
}

// 'user' + 'name' -> 'user.name'. Unusual names are quoted: user["first.name"]
function childPath(path, key) {
  if (!/^[\w-]+$/.test(key)) return `${path}[${JSON.stringify(key)}]`;
  return path ? `${path}.${key}` : key;
}

// Returns { fields } or { problem }. The whole response has the path ''.
// Items of a list share one path, so 'items[]' describes all of them together.
export function extractSchema(json) {
  if (json === undefined) return { problem: 'not-json' };
  const fields = new Map();

  function visit(value, path, parent, depth) {
    if (fields.size > MAX_FIELDS) return;
    const type = typeOf(value);
    const field = fields.get(path) ?? { path, parent, types: [] };
    if (!field.types.includes(type)) field.types.push(type);
    fields.set(path, field);

    if (depth === MAX_DEPTH) return;
    if (type === 'array') {
      for (const item of value.slice(0, MAX_LIST_ITEMS)) visit(item, `${path}[]`, path, depth + 1);
    } else if (type === 'object') {
      for (const [key, child] of Object.entries(value)) {
        visit(child, childPath(path, key), path, depth + 1);
      }
    }
  }

  visit(json, '', null, 0);
  if (fields.size > MAX_FIELDS) return { problem: 'too-many-fields' };
  return { fields: [...fields.values()] };
}

const isListItem = (field) => field.path.endsWith('[]');
const withoutNull = (types) => types.filter((type) => type !== 'null');

// A field can only be called missing (or new) if the object around it is there.
// So an empty list says nothing about its items, and when a whole object is
// gone only that object is reported, not everything inside it.
function absentFrom(fields, others) {
  const byPath = new Map(others.map((field) => [field.path, field]));
  return fields.filter(
    (field) =>
      !byPath.has(field.path) &&
      !isListItem(field) &&
      byPath.get(field.parent)?.types.includes('object'),
  );
}

export function diffSchemas(baseline, latest) {
  const now = new Map(latest.map((field) => [field.path, field]));

  const missing = absentFrom(baseline, latest).map((field) => ({
    kind: 'missing', path: field.path, expected: field.types, actual: [],
  }));

  const changed = baseline
    .filter((field) => {
      // null means "no value right now", so it is never a type change.
      const known = withoutNull(field.types);
      const seen = withoutNull(now.get(field.path)?.types ?? []);
      return known.length > 0 && seen.some((type) => !known.includes(type));
    })
    .map((field) => ({
      kind: 'type', path: field.path, expected: field.types, actual: now.get(field.path).types,
    }));

  const added = absentFrom(latest, baseline).map((field) => ({
    kind: 'added', path: field.path, expected: [], actual: field.types,
  }));

  return [...missing, ...changed, ...added];
}

// New fields do not break the programs that use an API, so they never alert.
export const isBreaking = (change) => change.kind !== 'added';
