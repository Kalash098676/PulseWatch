import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { useSubmit } from '../hooks/useSubmit.js';
import Field from './Field.jsx';

const INTERVALS = [
  [30, 'Every 30 seconds'],
  [60, 'Every minute'],
  [300, 'Every 5 minutes'],
  [900, 'Every 15 minutes'],
  [3600, 'Every hour'],
];
const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR'];

// Adds a monitor, or edits the one passed as `monitor`. The browser's own
// <dialog> element handles focus, the Escape key and the backdrop.
export default function MonitorDialog({ monitor, onClose, onSaved }) {
  const dialog = useRef(null);
  const [values, setValues] = useState({
    name: monitor?.name ?? '',
    url: monitor?.url ?? 'https://',
    intervalSeconds: monitor?.intervalSeconds ?? 60,
    expectedText: monitor?.expectedText ?? '',
    responseLimitMs: monitor?.responseLimitMs ?? 1000,
    costPerMinute: monitor?.costPerMinute || '',
    currency: monitor?.currency ?? 'USD',
    schemaCheck: monitor?.schemaCheck ?? false,
  });

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  const { submit, submitting, error } = useSubmit(async () => {
    const path = monitor ? `/monitors/${monitor.id}` : '/monitors';
    await api(path, { method: monitor ? 'PATCH' : 'POST', body: values });
    onSaved();
    onClose();
  });

  const bind = (name) => ({
    id: name,
    value: values[name],
    error: error?.fields?.[name],
    onChange: (event) => setValues({ ...values, [name]: event.target.value }),
  });

  return (
    <dialog
      ref={dialog}
      className="card dialog"
      aria-labelledby="dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <form onSubmit={submit} noValidate>
        <h2 id="dialog-title">{monitor ? 'Edit monitor' : 'Add a monitor'}</h2>
        {error && <p className="form-error" role="alert">{error.message}</p>}

        <Field label="Name" placeholder="Company website" {...bind('name')} />
        <Field label="URL" type="url" {...bind('url')} />
        <Field label="Check interval" {...bind('intervalSeconds')}>
          {INTERVALS.map(([seconds, label]) => (
            <option key={seconds} value={seconds}>{label}</option>
          ))}
        </Field>
        <Field
          label="Text the page must contain (optional)"
          hint="The check fails when this text is missing. Upper and lower case matter."
          {...bind('expectedText')}
        />

        <Field
          label="Response time limit in ms"
          type="number"
          min="50"
          max="10000"
          hint="The slowdown forecast estimates when this may be crossed."
          {...bind('responseLimitMs')}
        />

        <div className="field-pair">
          <Field
            label="Loss per minute of downtime (optional)"
            type="number"
            min="0"
            max="1000000"
            step="0.01"
            hint="Used to estimate what outages cost you. Never shown publicly."
            {...bind('costPerMinute')}
          />
          <Field label="Currency" {...bind('currency')}>
            {CURRENCIES.map((currency) => <option key={currency}>{currency}</option>)}
          </Field>
        </div>

        <label className="checkbox">
          <input
            type="checkbox"
            checked={values.schemaCheck}
            onChange={(event) => setValues({ ...values, schemaCheck: event.target.checked })}
          />
          <span>
            Watch JSON fields
            <small className="muted">
              For JSON APIs. Alerts when a field disappears or changes its type.
            </small>
          </span>
        </label>

        <div className="dialog-actions">
          <button type="button" className="button button-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="button" disabled={submitting}>
            {submitting ? 'Saving…' : 'Save monitor'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
