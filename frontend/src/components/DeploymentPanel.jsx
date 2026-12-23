import { useState } from 'react';
import { api } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { usePolling } from '../hooks/usePolling.js';
import { formatDateTime } from '../utils/format.js';
import DeployComparison from './DeployComparison.jsx';
import Field from './Field.jsx';
import MessageForm from './MessageForm.jsx';

const WINDOWS = [['1h', '1 hour'], ['6h', '6 hours'], ['24h', '24 hours']];

function Comparison({ path }) {
  const { data, error } = usePolling(path, 10_000);
  if (!data) return <p className="muted">{error ? error.message : 'Loading…'}</p>;
  return <DeployComparison comparison={data} />;
}

// Deployment section of the monitor page: mark, choose, compare, remove.
export default function DeploymentPanel({ monitorId, deployments, onChange }) {
  const showToast = useToast();
  const [chosen, setChosen] = useState(null);
  const [period, setPeriod] = useState('1h');
  const [error, setError] = useState(null);

  // Falls back to the newest one, also when the chosen one was removed.
  const selected = deployments.find(({ id }) => id === chosen) ?? deployments[0];
  const base = `/monitors/${monitorId}/deployments`;

  async function remove() {
    setError(null);
    try {
      await api(`${base}/${selected.id}`, { method: 'DELETE' });
      await onChange();
      showToast('Deployment mark removed.');
    } catch (err) {
      setError(err);
    }
  }

  return (
    <div className="stack">
      <MessageForm
        id="deployment"
        label="Just released something? Name it and mark this moment"
        buttonLabel="Mark deployment"
        maxLength={60}
        onSend={async (label) => {
          const { deployment } = await api(base, { method: 'POST', body: { label } });
          await onChange();
          setChosen(deployment.id);
          showToast(`${label} marked.`);
        }}
      />
      {error && <p className="form-error" role="alert">{error.message}</p>}

      {!selected && <p className="muted">No deployments marked yet.</p>}
      {selected && (
        <>
          <div className="deployment-controls">
            <Field
              id="chosen-deployment"
              label="Deployment"
              value={selected.id}
              onChange={(event) => setChosen(event.target.value)}
            >
              {deployments.map((deployment) => (
                <option key={deployment.id} value={deployment.id}>
                  {deployment.label} ({formatDateTime(deployment.deployedAt)})
                </option>
              ))}
            </Field>
            <div className="button-row" role="group" aria-label="Comparison window">
              {WINDOWS.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className="chip"
                  aria-pressed={period === value}
                  onClick={() => setPeriod(value)}
                >
                  {label}
                </button>
              ))}
              <button type="button" className="chip" onClick={remove}>Remove mark</button>
            </div>
          </div>
          <Comparison path={`${base}/${selected.id}/comparison?window=${period}`} />
        </>
      )}
    </div>
  );
}
