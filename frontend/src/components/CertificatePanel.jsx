import { formatDateTime } from '../utils/format.js';

// Certificate dates are in UTC, so the page and the alerts name the same day.
const formatDate = (date) =>
  new Date(date).toLocaleDateString([], { dateStyle: 'medium', timeZone: 'UTC' });

function formatDays(days) {
  if (days < 1) return 'less than a day';
  return days === 1 ? '1 day' : `${days} days`;
}

// Icon, title and explanation for every state the server can give.
function explain({ state, daysLeft, validTo, problem, error }) {
  switch (state) {
    case 'waiting':
      return ['…', 'Waiting for the first look', 'The certificate is read together with the next check.'];
    case 'unreadable':
      return ['…', 'No certificate could be read', `${error} PulseWatch tries again every hour.`];
    case 'expired':
      return ['✕', `Expired on ${formatDate(validTo)}`, 'Browsers now warn visitors away from this site. Renew the certificate.'];
    case 'invalid':
      return ['✕', 'Browsers do not trust this certificate', problem];
    case 'expiring':
      return ['!', `Expires in ${formatDays(daysLeft)}`, `Renew it before ${formatDate(validTo)}, or browsers will warn your visitors.`];
    default:
      return ['✓', `Valid for ${formatDays(daysLeft)}`, `Expires on ${formatDate(validTo)}.`];
  }
}

export default function CertificatePanel({ certificate }) {
  if (certificate.state === 'not-https') {
    return <p className="muted">This monitor uses http://, so there is no certificate to watch.</p>;
  }
  const [icon, title, text] = explain(certificate);

  return (
    <div className={`result-box certificate-${certificate.state}`}>
      <p className="result-title" role="status">
        <span aria-hidden="true">{icon}</span> <strong>{title}</strong>
      </p>
      <p className="muted">{text}</p>
      {certificate.validTo && (
        <small className="muted break-word">
          Issued by {certificate.issuer} on {formatDate(certificate.validFrom)}. Last read{' '}
          {formatDateTime(certificate.checkedAt)}.
        </small>
      )}
    </div>
  );
}
