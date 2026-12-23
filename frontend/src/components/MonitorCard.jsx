import { Link } from 'react-router';
import { formatMs, formatPercent, timeAgo } from '../utils/format.js';
import { shownStatus } from '../utils/status.js';
import PulseDot from './PulseDot.jsx';
import Sparkline from './Sparkline.jsx';
import StatusBadge from './StatusBadge.jsx';

export default function MonitorCard({ monitor }) {
  const status = shownStatus(monitor);
  const { health } = monitor;

  return (
    <Link to={`/monitors/${monitor.id}`} className={`card card-hover monitor-card is-${status}`}>
      <div className="row-between">
        <h2 className="monitor-name"><PulseDot status={status} /> {monitor.name}</h2>
        <StatusBadge status={status} />
      </div>
      <small className="muted truncate">{monitor.url}</small>
      <Sparkline checks={monitor.recent} />
      <dl className="facts">
        <div><dt>Uptime 24 h</dt><dd>{formatPercent(monitor.uptime24h)}</dd></div>
        <div><dt>Average</dt><dd>{formatMs(monitor.averageMs)}</dd></div>
        <div>
          <dt>Health</dt>
          <dd>
            {health.score == null ? '–' : (
              <span className={`health-badge health-${health.label}`}>
                <strong>{health.score}</strong>
              </span>
            )}
          </dd>
        </div>
      </dl>
      <small className="muted">
        {monitor.lastCheckedAt ? `Checked ${timeAgo(monitor.lastCheckedAt)}` : 'Not checked yet'}
      </small>
    </Link>
  );
}
