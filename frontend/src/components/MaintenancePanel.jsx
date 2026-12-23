import { useState } from 'react';
import { api } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { useSubmit } from '../hooks/useSubmit.js';
import Field from './Field.jsx';
import MaintenanceList from './MaintenanceList.jsx';

const DURATIONS = [
  [15, '15 minutes'], [30, '30 minutes'], [60, '1 hour'], [120, '2 hours'], [240, '4 hours'],
  [480, '8 hours'], [1440, '1 day'], [4320, '3 days'], [10080, '7 days'],
];
const EMPTY = { startsAt: '', minutes: 60, note: '' };

// Maintenance section of the monitor page: plan, cancel and end.
export default function MaintenancePanel({ monitorId, windows, onChange }) {
  const showToast = useToast();
  const [values, setValues] = useState(EMPTY);
  const [endError, setEndError] = useState(null);
  const base = `/monitors/${monitorId}/maintenance`;

  const { submit, submitting, error } = useSubmit(async () => {
    const body = {
      // The form shows local time, the server works in UTC.
      startsAt: values.startsAt && new Date(values.startsAt).toISOString(),
      minutes: Number(values.minutes),
      note: values.note,
    };
    await api(base, { method: 'POST', body });
    setValues(EMPTY);
    await onChange();
    showToast(body.startsAt ? 'Maintenance planned.' : 'Maintenance started.');
  });

  async function end(window) {
    setEndError(null);
    try {
      await api(`${base}/${window.id}`, { method: 'DELETE' });
      await onChange();
      showToast(window.state === 'active' ? 'Maintenance ended.' : 'Maintenance cancelled.');
    } catch (err) {
      setEndError(err);
    }
  }

  const bind = (name) => ({
    id: `maintenance-${name}`,
    value: values[name],
    error: error?.fields?.[name],
    onChange: (event) => setValues({ ...values, [name]: event.target.value }),
  });
  const message = endError || error;

  return (
    <div className="stack">
      <p className="muted">
        Checks continue during maintenance, but they open no incidents, send no alerts and do not
        count towards uptime.
      </p>
      <form className="maintenance-form" onSubmit={submit} noValidate>
        <Field label="Start" type="datetime-local" hint="Leave empty to start now." {...bind('startsAt')} />
        <Field label="Duration" {...bind('minutes')}>
          {DURATIONS.map(([minutes, label]) => <option key={minutes} value={minutes}>{label}</option>)}
        </Field>
        <Field
          label="Note (optional)"
          maxLength={200}
          hint="Shown on your public status page."
          {...bind('note')}
        />
        <button type="submit" className="button" disabled={submitting}>
          {submitting ? 'Saving…' : 'Plan maintenance'}
        </button>
      </form>
      {message && <p className="form-error" role="alert">{message.message}</p>}

      {windows.length > 0 && (
        <MaintenanceList
          windows={windows}
          renderAction={(window) =>
            window.state !== 'over' && (
              <div>
                <button type="button" className="chip" onClick={() => end(window)}>
                  {window.state === 'active' ? 'End now' : 'Cancel'}
                </button>
              </div>
            )
          }
        />
      )}
    </div>
  );
}
