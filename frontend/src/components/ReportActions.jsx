import { useState } from 'react';
import { useSubmit } from '../hooks/useSubmit.js';
import Field from './Field.jsx';

// Shown under a visitor report: reply by email, or turn it into an incident.
export default function ReportActions({ alert, monitors, onCreateIncident }) {
  const [open, setOpen] = useState(false);
  const [monitorId, setMonitorId] = useState(alert.monitorId ?? '');
  const [message, setMessage] = useState('We are looking into this problem.');
  const { submit, submitting, error } = useSubmit(async () => {
    await onCreateIncident(alert.id, { monitorId, message });
    setOpen(false);
  });

  return (
    <>
      <div className="feedback">
        {alert.contactEmail && (
          <a className="chip" href={`mailto:${encodeURIComponent(alert.contactEmail)}`}>
            Reply to {alert.contactEmail}
          </a>
        )}
        {alert.incidentId ? (
          <span className="tag">Incident created</span>
        ) : (
          <button type="button" className="chip" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Cancel' : 'Create incident'}
          </button>
        )}
      </div>

      {open && (
        <form className="report-actions" onSubmit={submit} noValidate>
          {error && <p className="form-error" role="alert">{error.message}</p>}
          <Field
            id={`service-${alert.id}`}
            label="Affected service"
            value={monitorId}
            error={error?.fields?.monitorId}
            onChange={(event) => setMonitorId(event.target.value)}
          >
            <option value="">Choose a service</option>
            {monitors.map((monitor) => (
              <option key={monitor.id} value={monitor.id}>{monitor.name}</option>
            ))}
          </Field>
          <Field
            id={`first-update-${alert.id}`}
            label="First public update"
            hint="Everyone can read this on your status page."
            maxLength={500}
            value={message}
            error={error?.fields?.message}
            onChange={(event) => setMessage(event.target.value)}
          />
          <button type="submit" className="button" disabled={submitting}>
            {submitting ? 'Creating…' : 'Publish incident'}
          </button>
        </form>
      )}
    </>
  );
}
