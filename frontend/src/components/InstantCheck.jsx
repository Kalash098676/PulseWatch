import { useState } from 'react';
import { api } from '../api/client.js';
import { useSubmit } from '../hooks/useSubmit.js';
import { formatBytes, formatMs } from '../utils/format.js';
import CauseHint from './CauseHint.jsx';
import Field from './Field.jsx';

export default function InstantCheck() {
  const [address, setAddress] = useState('');
  const [answer, setAnswer] = useState(null);

  const { submit, submitting, error } = useSubmit(async () => {
    setAnswer(null);
    // Be helpful when someone types just "example.com".
    const url = /^[a-z]+:\/\//i.test(address) ? address : `https://${address}`;
    setAnswer(await api('/instant-check', { method: 'POST', body: { url } }));
  });
  const result = answer?.result;

  return (
    <div className="card instant">
      <form className="inline-form" onSubmit={submit} noValidate>
        <Field
          id="instant-url"
          label="Check any public website now"
          placeholder="yourwebsite.com"
          inputMode="url"
          autoComplete="url"
          value={address}
          error={error?.message}
          onChange={(event) => setAddress(event.target.value)}
        />
        <button type="submit" className="button" disabled={submitting || !address.trim()}>
          {submitting ? 'Checking…' : 'Check now'}
        </button>
      </form>

      <div aria-live="polite">
        {result && (
          <div className={`instant-result ${result.ok ? 'is-good' : 'is-bad'}`}>
            <strong>{result.ok ? '✓ Reachable' : '✕ Problem found'}</strong>
            <span>{new URL(answer.url).hostname}</span>
            {result.statusCode && <span>Status {result.statusCode}</span>}
            <span>{formatMs(result.responseTimeMs)}</span>
            {result.sizeBytes != null && <span>{formatBytes(result.sizeBytes)}</span>}
            {result.error && <span>{result.error}</span>}
          </div>
        )}
        {result?.hint && <CauseHint hint={result.hint} />}
      </div>
    </div>
  );
}
