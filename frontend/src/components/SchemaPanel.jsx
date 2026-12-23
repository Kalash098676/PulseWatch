import { useSubmit } from '../hooks/useSubmit.js';
import { formatDateTime } from '../utils/format.js';

const STATES = {
  waiting: ['…', 'Waiting for the first JSON response'],
  unchanged: ['✓', 'Fields match the baseline'],
  checking: ['…', 'A change was seen. Confirming it with the next checks'],
  changed: ['✕', 'The API response has changed'],
};
const KINDS = {
  missing: 'Missing field',
  type: 'Type changed',
  added: 'New field',
  'not-json': 'Response is not JSON',
  'too-many-fields': 'Too many fields to compare',
};
const formatTypes = (types) => types.join(' or ') || '–';

// `onAccept` is left out in the simulator, where nobody owns the monitor.
export default function SchemaPanel({ schema, onAccept }) {
  const { submit, submitting, error } = useSubmit(() => onAccept());

  if (schema.state === 'off') {
    return (
      <p className="muted">
        Is this a JSON API? Choose Edit and turn on “Watch JSON fields” to be told when a field
        disappears or changes its type.
      </p>
    );
  }
  const [icon, title] = STATES[schema.state];

  return (
    <div className={`result-box schema-${schema.state}`}>
      <p className="result-title" role="status">
        <span aria-hidden="true">{icon}</span> <strong>{title}</strong>
      </p>

      {schema.changes.length > 0 && (
        <div className="table-scroll">
          <table>
            <thead><tr><th>Change</th><th>Field</th><th>Baseline</th><th>Now</th></tr></thead>
            <tbody>
              {schema.changes.map((change) => (
                <tr key={`${change.kind} ${change.path}`}>
                  <td>{KINDS[change.kind]}</td>
                  <td><code>{change.path || 'whole response'}</code></td>
                  <td>{formatTypes(change.expected)}</td>
                  <td>{formatTypes(change.actual)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {error && <p className="form-error" role="alert">{error.message}</p>}
      {onAccept && schema.canAccept && (
        <p className="result-action">
          <button type="button" className="button" disabled={submitting} onClick={submit}>
            {submitting ? 'Saving…' : 'Accept as new baseline'}
          </button>
          <small className="muted">Use this when the change was intended.</small>
        </p>
      )}

      {schema.fields.length > 0 && (
        <details>
          <summary className="muted">
            Baseline: {schema.fields.length} fields, saved {formatDateTime(schema.acceptedAt)}
          </summary>
          <ul className="field-list">
            {schema.fields.map(({ path, types }) => (
              <li key={path}><code>{path || 'whole response'}</code> {formatTypes(types)}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
