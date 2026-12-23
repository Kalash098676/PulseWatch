import { useState } from 'react';
import { useSubmit } from '../hooks/useSubmit.js';
import Field from './Field.jsx';

// One line of text and a button: incident updates and problem reports.
export default function MessageForm({ id, label, buttonLabel, maxLength, onSend }) {
  const [message, setMessage] = useState('');
  const { submit, submitting, error } = useSubmit(async () => {
    await onSend(message);
    setMessage('');
  });

  return (
    <form className="inline-form" onSubmit={submit}>
      <Field
        id={id}
        label={label}
        error={error?.message}
        value={message}
        maxLength={maxLength}
        required
        onChange={(event) => setMessage(event.target.value)}
      />
      <button type="submit" className="button" disabled={submitting}>
        {submitting ? 'Sending…' : buttonLabel}
      </button>
    </form>
  );
}
