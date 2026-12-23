import { formatDateTime, formatDuration } from '../utils/format.js';
import CauseHint from './CauseHint.jsx';

// "Started ... · Lasted 12 min"
function describeTime({ startedAt, resolvedAt }) {
  const started = `Started ${formatDateTime(startedAt)}`;
  if (!resolvedAt) return `${started} · still open`;
  return `${started} · Lasted ${formatDuration(new Date(resolvedAt) - new Date(startedAt))}`;
}

// Everything that happened, newest first, down to the start of the incident.
function Timeline({ incident }) {
  return (
    <ol className="timeline updates" reversed>
      {incident.updates.toReversed().map((update, index) => (
        <li
          key={`${update.createdAt} ${update.message}`}
          className={index === 0 && incident.status === 'resolved' ? 'is-good' : ''}
        >
          <p>{update.message}</p>
          <small className="muted">{formatDateTime(update.createdAt)}</small>
        </li>
      ))}
      <li className="is-bad">
        <p>Incident started</p>
        <small className="muted">{formatDateTime(incident.startedAt)}</small>
      </li>
    </ol>
  );
}

// Used on the private monitor page and the public status page.
// `renderActions` lets the owner's page add its update form.
export default function IncidentList({ incidents, renderActions }) {
  if (incidents.length === 0) return <p className="muted">No incidents recorded.</p>;

  return (
    <ul className="incidents">
      {incidents.map((incident) => (
        <li key={incident.id} className={`incident incident-${incident.status}`}>
          <div className="row-between">
            <strong>{incident.service ? `${incident.service}: service problem` : incident.cause}</strong>
            <span className="tag">{incident.status === 'open' ? 'Ongoing' : 'Resolved'}</span>
          </div>
          <small className="muted">{describeTime(incident)}</small>
          {incident.hint && <CauseHint hint={incident.hint} />}
          <Timeline incident={incident} />
          {renderActions?.(incident)}
        </li>
      ))}
    </ul>
  );
}
