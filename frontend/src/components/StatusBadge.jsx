import Icon from './Icon.jsx';

const STATUSES = {
  operational: ['Operational', 'check'],
  degraded: ['Degraded', 'warning'],
  down: ['Down', 'cross'],
  maintenance: ['Maintenance', 'tool'],
  paused: ['Paused', 'pause'],
  pending: ['Waiting for first check', 'clock'],
};

// Icon, text and colour together, so the colour is never the only signal.
export default function StatusBadge({ status }) {
  const [label, icon] = STATUSES[status];
  return (
    <span className={`status status-${status}`}>
      <Icon name={icon} />
      {label}
    </span>
  );
}
