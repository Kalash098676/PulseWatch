import { Link } from 'react-router';
import { formatTime } from '../utils/format.js';
import Icon from './Icon.jsx';

// The server decides the overall status, so the badge always says the same.
const OVERALL = {
  operational: ['check', 'All systems operational'],
  degraded: ['warning', 'Some services have problems'],
  down: ['cross', 'Some services are down'],
  maintenance: ['tool', 'Maintenance in progress'],
  pending: ['clock', 'No current data'],
};

// "2 of 3 services are operational."
function summarise(services) {
  if (services.length === 0) return 'The owner has not added any services.';
  const working = services.filter(({ status }) => status === 'operational').length;
  const noun = services.length === 1 ? 'service is' : 'services are';
  return `${working} of ${services.length} ${noun} operational.`;
}

// The answer to "is it working?", large enough to read at a glance.
export default function StatusBanner({ owner, overall, services, updatedAt }) {
  const [icon, title] = OVERALL[overall];
  return (
    <header className={`card banner banner-${overall}`}>
      <span className="banner-icon"><Icon name={icon} /></span>
      <div className="min-zero">
        <p className="muted break-word">{owner}: service status</p>
        <h1 aria-live="polite">{services.length === 0 ? 'No services are listed yet' : title}</h1>
        <p>{summarise(services)}</p>
        <p className="banner-note muted">
          Updated at {formatTime(updatedAt)}. Refreshes by itself.{' '}
          <Link to="#report">Something wrong?</Link>
        </p>
      </div>
    </header>
  );
}
