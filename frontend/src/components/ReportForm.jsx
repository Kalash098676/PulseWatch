import { useState } from 'react';
import { api } from '../api/client.js';
import { useSubmit } from '../hooks/useSubmit.js';
import Field from './Field.jsx';

// The public "Report a problem" form.
export default function ReportForm({ slug, services, onSent }) {
  const [values, setValues] = useState({ monitorId: '', message: '', email: '' });
  const { submit, submitting, error } = useSubmit(async () => {
    const answer = await api(`/status/${slug}/reports`, { method: 'POST', body: values });
    onSent(answer.message);
  });

  const bind = (name) => ({
    id: name,
    value: values[name],
    error: error?.fields[name],
    onChange: (event) => setValues({ ...values, [name]: event.target.value }),
  });

  return (
    <form className="card stack report-form" onSubmit={submit} noValidate>
      <h2>Report a problem</h2>
      {error && <p className="form-error" role="alert">{error.message}</p>}
      <Field label="Which service is affected?" {...bind('monitorId')}>
        <option value="">I am not sure</option>
        {services.map((service) => (
          <option key={service.id} value={service.id}>{service.name}</option>
        ))}
      </Field>
      <Field label="What went wrong?" maxLength={300} {...bind('message')} />
      <Field
        label="Your email (optional)"
        type="email"
        autoComplete="email"
        hint="Only the owner of this page sees it, so they can reply to you."
        {...bind('email')}
      />
      <button type="submit" className="button" disabled={submitting}>
        {submitting ? 'Sending…' : 'Send report'}
      </button>
    </form>
  );
}
