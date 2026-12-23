import { Link } from 'react-router';
import { timeAgo } from '../utils/format.js';
import ReportActions from './ReportActions.jsx';

const TYPES = {
  down: { icon: '✕', label: 'Down' },
  recovered: { icon: '✓', label: 'Recovered' },
  anomaly: { icon: '◆', label: 'Unusual' },
  schema: { icon: '≠', label: 'API change' },
  certificate: { icon: '!', label: 'SSL certificate' },
  report: { icon: '!', label: 'Report' },
};

// The alerts on the dashboard, with buttons to judge them.
export default function AlertList({ alerts, monitors, onFeedback, onCreateIncident }) {
  if (alerts.length === 0) return <p className="muted">No alerts. All quiet.</p>;

  return (
    <ul className="alerts">
      {alerts.map((alert) => (
        <li key={alert.id} className={`alert alert-${alert.type} ${alert.read ? '' : 'is-unread'}`}>
          <span className="alert-icon" aria-hidden="true">{TYPES[alert.type].icon}</span>
          <div className="alert-body">
            <p>{alert.message}</p>
            <small className="muted">
              {TYPES[alert.type].label} · {timeAgo(alert.createdAt)}
              {onFeedback && alert.monitorId && (
                <> · <Link to={`/monitors/${alert.monitorId}`}>Open monitor</Link></>
              )}
            </small>
            {onFeedback && ['down', 'anomaly'].includes(alert.type) && (
              <div className="feedback" role="group" aria-label="Was this alert right?">
                {[['real', 'Real problem'], ['false', 'False alarm']].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className="chip"
                    aria-pressed={alert.feedback === value}
                    onClick={() => onFeedback(alert.id, value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {onCreateIncident && alert.type === 'report' && (
              <ReportActions alert={alert} monitors={monitors} onCreateIncident={onCreateIncident} />
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
