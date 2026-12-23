import CountUp from './CountUp.jsx';
import Icon from './Icon.jsx';

// `status` gives the card its colour. Without one, or at zero, it stays neutral:
// "0 down" is good news and should not look like an alarm.
export default function SummaryCard({ icon, label, value, note, status }) {
  return (
    <div className={`card card-hover summary ${status && value > 0 ? `status-${status}` : ''}`}>
      <span className="summary-icon"><Icon name={icon} /></span>
      <div>
        <strong className="stat-value"><CountUp value={value} /></strong>
        <p>{label}</p>
        <small className="muted">{note}</small>
      </div>
    </div>
  );
}
