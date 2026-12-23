import { usePolling } from '../hooks/usePolling.js';
import { formatMs } from '../utils/format.js';
import Heartbeat from './Heartbeat.jsx';
import Icon from './Icon.jsx';
import StatusBadge from './StatusBadge.jsx';

const POINTS = [
  ['pulse', 'Checks speed, size and content, not only whether the site answers'],
  ['bell', 'Opens an incident after three failed checks in a row'],
  ['grid', 'Gives you a public status page for your users'],
];

// Beside the login and signup forms. The heartbeat follows the live simulator,
// so it really turns red when somebody breaks the online store.
export default function AuthAside({ title }) {
  const { data: simulation } = usePolling('/demo', 4000);
  const alarm = Boolean(simulation && simulation.status !== 'operational');
  const latest = simulation?.graph.at(-1);

  return (
    <aside className="auth-aside" aria-label="About PulseWatch">
      <h2>{title}</h2>
      <Heartbeat alarm={alarm} />
      {/* Keeps its height while loading, so that nothing jumps. */}
      <p className="auth-live">
        {simulation && (
          <>
            <span className="muted">Live simulator</span>
            <StatusBadge status={simulation.status} />
            {latest && !latest.failed && <span className="muted">{formatMs(latest.ms)}</span>}
          </>
        )}
      </p>
      <ul className="auth-points">
        {POINTS.map(([icon, text]) => (
          <li key={icon}><Icon name={icon} /> {text}</li>
        ))}
      </ul>
    </aside>
  );
}
