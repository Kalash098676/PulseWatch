import { useState } from 'react';
import { api } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { usePolling } from '../hooks/usePolling.js';
import { useSubmit } from '../hooks/useSubmit.js';
import MessageForm from './MessageForm.jsx';

// Turns outage emails on, after a code proves that the address is the user's.
// Hidden when the server has no email service.
export default function EmailAlerts() {
  const showToast = useToast();
  const { data, reload } = usePolling('/email-alerts', 5 * 60_000);
  const [codeSent, setCodeSent] = useState(false);

  const request = useSubmit(async () => {
    const { message } = await api('/email-alerts/code', { method: 'POST' });
    setCodeSent(true);
    showToast(message);
  });
  const turnOff = useSubmit(async () => {
    await api('/email-alerts', { method: 'DELETE' });
    await reload();
    showToast('Email alerts are off.');
  });

  async function confirm(code) {
    await api('/email-alerts/confirm', { method: 'POST', body: { code } });
    await reload();
    setCodeSent(false);
    showToast('Email alerts are on.');
  }

  if (!data?.available) return null;
  const error = request.error || turnOff.error;

  return (
    <section className="card stack">
      <div>
        <h2>Email alerts</h2>
        <p className="muted break-word">
          {data.enabled
            ? `On. Outages and recoveries are sent to ${data.email}.`
            : `Get an email at ${data.email} when a site goes down or recovers.`}
        </p>
      </div>
      {error && <p className="form-error" role="alert">{error.message}</p>}
      {!data.enabled && codeSent && (
        <MessageForm
          id="email-code"
          label="Code from the email"
          buttonLabel="Confirm"
          maxLength={6}
          onSend={confirm}
        />
      )}
      <div>
        {data.enabled ? (
          <button type="button" className="chip" disabled={turnOff.submitting} onClick={turnOff.submit}>
            Turn off
          </button>
        ) : (
          <button type="button" className="chip" disabled={request.submitting} onClick={request.submit}>
            {request.submitting ? 'Sending…' : codeSent ? 'Send a new code' : 'Send me a code'}
          </button>
        )}
      </div>
    </section>
  );
}
