import { formatBytes, formatDateTime, formatMs } from '../utils/format.js';
import EmptyState from './EmptyState.jsx';

function resultOf(check) {
  if (check.maintenance) return ['maintenance', `Maintenance: ${check.ok ? 'OK' : check.error}`];
  if (!check.ok) return ['failed', `✕ ${check.error}`];
  return check.isAnomaly ? ['unusual', '◆ Unusual'] : ['ok', '✓ OK'];
}

// Table of the latest checks on the monitor page.
export default function CheckHistory({ checks }) {
  if (checks.length === 0) {
    return <EmptyState icon="clock" title="No checks yet" text="The first result appears within a few seconds." />;
  }
  return (
    <div className="table-scroll table-tall" tabIndex="0" role="region" aria-label="Check history">
      <table>
        <thead>
          <tr>
            <th>Time</th><th>Result</th><th>Status</th><th>Response</th>
            <th>Size</th><th>Text</th><th>Likely cause</th>
          </tr>
        </thead>
        <tbody>
          {checks.map((check) => {
            const [kind, text] = resultOf(check);
            return (
              <tr key={check.id}>
                <td>{formatDateTime(check.checkedAt)}</td>
                <td className={`result-${kind}`}>{text}</td>
                <td>{check.statusCode ?? '–'}</td>
                <td>{formatMs(check.responseTimeMs)}</td>
                <td>{formatBytes(check.sizeBytes)}</td>
                <td>{check.contentMatch == null ? '–' : check.contentMatch ? 'Found' : 'Missing'}</td>
                <td>{check.likelyCause ?? '–'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
