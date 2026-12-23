import CountUp from './CountUp.jsx';

export default function StatTile({ label, note, ...number }) {
  return (
    <div className="card stat">
      <span className="muted">{label}</span>
      <strong className="stat-value"><CountUp {...number} /></strong>
      {note && <small className="muted">{note}</small>}
    </div>
  );
}
