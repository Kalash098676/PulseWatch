import { formatPercent } from '../utils/format.js';
import PulseDot from './PulseDot.jsx';
import StatusBadge from './StatusBadge.jsx';
import UptimeBars from './UptimeBars.jsx';

// One service on the public status page.
export default function ServiceCard({ service }) {
  return (
    <article className="card card-hover service">
      <div className="row-between">
        <h3 className="monitor-name"><PulseDot status={service.status} /> {service.name}</h3>
        <StatusBadge status={service.status} />
      </div>
      <UptimeBars name={service.name} days={service.days} />
      <p className="muted">
        <strong className="service-uptime">{formatPercent(service.uptime)}</strong> uptime in the last 30 days
      </p>
    </article>
  );
}
