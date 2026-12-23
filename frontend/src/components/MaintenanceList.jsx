import { formatDateTime } from '../utils/format.js';

const STATES = { active: 'In progress', upcoming: 'Planned', over: 'Finished' };

// Used on the private monitor page and the public status page. `renderAction`
// lets the owner's page add its buttons.
export default function MaintenanceList({ windows, renderAction }) {
  return (
    <ul className="incidents">
      {windows.map((window) => (
        <li key={window.id} className={`incident maintenance-${window.state}`}>
          <div className="row-between">
            <strong>{[window.service, window.note || 'Maintenance'].filter(Boolean).join(': ')}</strong>
            <span className="tag">{STATES[window.state]}</span>
          </div>
          <small className="muted">
            {formatDateTime(window.startsAt)} to {formatDateTime(window.endsAt)}
          </small>
          {renderAction?.(window)}
        </li>
      ))}
    </ul>
  );
}
