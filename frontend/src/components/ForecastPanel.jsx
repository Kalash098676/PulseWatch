import { formatMs } from '../utils/format.js';
import ForecastChart from './ForecastChart.jsx';

// An estimate should not look exact: days (or hours) and a date, no minutes.
function roughTime(crossesAt) {
  const hours = Math.max((new Date(crossesAt) - Date.now()) / 3_600_000, 0);
  if (hours < 1.5) return 'within about an hour';
  if (hours < 48) return `in about ${Math.round(hours)} hours`;
  return `in about ${Math.round(hours / 24)} days`;
}

// Icon, title and explanation for every answer the server can give.
function explain(forecast) {
  const { state, limitMs, currentMs, msPerDay, crossesAt, hours, neededHours } = forecast;
  const limit = formatMs(limitMs);

  switch (state) {
    case 'not-enough-data':
      return ['…', 'Not enough data', `A forecast needs ${neededHours} hours of checks, so that a normal daily rhythm is not mistaken for a slowdown. ${hours} hours collected so far.`];
    case 'no-recent-data':
      return ['…', 'No recent data', 'There were no successful checks in the last few hours.'];
    case 'over-limit':
      return ['✕', 'Already over the limit', `Typical response time is ${formatMs(currentMs)}. Your limit is ${limit}.`];
    case 'no-upward-trend':
      return ['✓', 'No upward trend', `Typical response time is ${formatMs(currentMs)}, below your limit of ${limit}.`];
    case 'rising-slowly':
      return ['↗', 'Rising slowly', `About ${msPerDay} ms slower each day, now ${formatMs(currentMs)}. The limit of ${limit} is more than 30 days away.`];
    default:
      return ['↗', `May cross ${limit} ${roughTime(crossesAt)}`, `About ${msPerDay} ms slower each day, now ${formatMs(currentMs)}. Estimated date: ${new Date(crossesAt).toLocaleDateString([], { dateStyle: 'medium' })}.`];
  }
}

export default function ForecastPanel({ forecast }) {
  const [icon, title, text] = explain(forecast);

  return (
    <div className={`result-box forecast-${forecast.state}`}>
      <p className="result-title" role="status">
        <span aria-hidden="true">{icon}</span> <strong>{title}</strong>
      </p>
      <p className="muted">{text}</p>
      {forecast.history.length > 1 && <ForecastChart {...forecast} />}
      {forecast.line && (
        <small className="muted">
          This is an estimate. It assumes that the last days continue in a straight line.
        </small>
      )}
    </div>
  );
}
