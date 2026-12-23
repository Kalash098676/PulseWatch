import { formatDateTime, formatDuration, formatMoney } from '../utils/format.js';

const SHOWN = 5;

export default function DowntimeCost({ cost }) {
  const { days, costPerMinute, currency, count, downtimeMs, total, incidents } = cost;

  if (costPerMinute === 0) {
    return (
      <p className="muted">
        Choose Edit and enter your loss per minute to see what downtime costs you.
      </p>
    );
  }

  // In minutes, so that the calculation below can be checked by hand.
  const minutes = (downtimeMs / 60_000).toLocaleString([], { maximumFractionDigits: 1 });

  return (
    <>
      <p className="cost-total" role="status">
        <strong>{formatMoney(total, currency)}</strong>
        <span className="muted"> estimated loss in the last {days} days</span>
      </p>
      <p className="muted">
        {count === 0
          ? 'No downtime in this period.'
          : `${minutes} minutes of downtime in ${count} ${count === 1 ? 'incident' : 'incidents'} × ${formatMoney(costPerMinute, currency)} per minute`}
      </p>

      {count > 0 && (
        <div className="table-scroll" tabIndex="0" role="region" aria-label="Cost of each incident">
          <table>
            <thead><tr><th>Incident</th><th>Downtime</th><th>Estimated loss</th></tr></thead>
            <tbody>
              {incidents.slice(0, SHOWN).map((incident) => (
                <tr key={incident.id}>
                  <td>{formatDateTime(incident.startedAt)}</td>
                  <td>{formatDuration(incident.downtimeMs)}{incident.ongoing && ' so far'}</td>
                  <td>{formatMoney(incident.cost, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {count > SHOWN && <small className="muted">Showing the latest {SHOWN} of {count} incidents.</small>}
      <p><small className="muted">
        An estimate based on your own number. Only you can see it. Long gaps without
        checks are not counted.
      </small></p>
    </>
  );
}
