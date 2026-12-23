import { formatDuration, formatMs, formatPercent } from '../utils/format.js';

const VERDICTS = {
  better: ['✓', 'Better after this deployment'],
  worse: ['✕', 'Worse after this deployment'],
  similar: ['=', 'No clear change'],
  'not-enough-data': ['…', 'Not enough data yet'],
};

// "+50 ms" or "−3 points". Nothing when one of the values is missing.
function change(before, after, unit) {
  if (before == null || after == null) return '–';
  const difference = Math.round((after - before) * 10) / 10;
  if (difference === 0) return 'No change';
  return `${difference > 0 ? '+' : '−'}${Math.abs(difference).toLocaleString()} ${unit}`;
}

// The result of GET .../comparison. Also used by the simulator.
export default function DeployComparison({ comparison }) {
  const { before, after, verdict, windowMs, requestedMs, minChecks } = comparison;
  const [icon, title] = VERDICTS[verdict];

  return (
    <div className={`result-box comparison-${verdict}`}>
      <p className="result-title" role="status">
        <span aria-hidden="true">{icon}</span> <strong>{title}</strong>
      </p>
      <div className="table-scroll">
        <table>
          <thead><tr><th>Measure</th><th>Before</th><th>After</th><th>Change</th></tr></thead>
          <tbody>
            <tr>
              <td>Response time</td>
              <td>{formatMs(before.averageMs)}</td>
              <td>{formatMs(after.averageMs)}</td>
              <td>{change(before.averageMs, after.averageMs, 'ms')}</td>
            </tr>
            <tr>
              <td>Error rate</td>
              <td>{formatPercent(before.errorRate)}</td>
              <td>{formatPercent(after.errorRate)}</td>
              <td>{change(before.errorRate, after.errorRate, 'points')}</td>
            </tr>
            <tr>
              <td>Checks</td>
              <td>{before.checks}</td>
              <td>{after.checks}</td>
              <td>–</td>
            </tr>
          </tbody>
        </table>
      </div>
      <small className="muted">
        Compares {formatDuration(windowMs)} before with {formatDuration(windowMs)} after
        {windowMs < requestedMs && ` (${formatDuration(requestedMs)} selected)`}.
        {verdict === 'not-enough-data' && ` At least ${minChecks} checks are needed on each side.`}
        {verdict !== 'not-enough-data' &&
          ' The timing matches the deployment, but something else may be the cause.'}
      </small>
    </div>
  );
}
