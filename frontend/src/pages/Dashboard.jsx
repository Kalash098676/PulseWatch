import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api/client.js';
import AlertList from '../components/AlertList.jsx';
import EmailAlerts from '../components/EmailAlerts.jsx';
import EmptyState from '../components/EmptyState.jsx';
import MonitorCard from '../components/MonitorCard.jsx';
import MonitorDialog from '../components/MonitorDialog.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Reveal from '../components/Reveal.jsx';
import { SkeletonCards } from '../components/Skeleton.jsx';
import SummaryCard from '../components/SummaryCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { usePolling } from '../hooks/usePolling.js';
import { formatMs, formatPercent } from '../utils/format.js';
import { shownStatus } from '../utils/status.js';

const REFRESH_MS = 5000;

function average(values, decimals) {
  const known = values.filter((value) => value != null);
  if (known.length === 0) return null;
  const mean = known.reduce((sum, value) => sum + value, 0) / known.length;
  return Number(mean.toFixed(decimals));
}

// { operational: 2, down: 1, ... } with 0 for every status that does not occur.
function countStatuses(monitors) {
  const counts = { operational: 0, degraded: 0, down: 0, maintenance: 0, paused: 0, pending: 0 };
  for (const monitor of monitors) counts[shownStatus(monitor)] += 1;
  return counts;
}

function describe({ operational, degraded, down }) {
  const services = (count) => `${count} ${count === 1 ? 'service' : 'services'}`;
  if (down > 0) return `${services(down)} down. Look at ${down === 1 ? 'it' : 'them'} first.`;
  if (degraded > 0) return `${services(degraded)} with problems. Nothing is down.`;
  if (operational > 0) return 'Everything you watch is working.';
  return 'Your websites and their health at a glance.';
}

// Explains why the three status cards may not add up to the total.
function describeRest({ maintenance, paused, pending }) {
  const rest = [
    maintenance && `${maintenance} in maintenance`,
    paused && `${paused} paused`,
    pending && `${pending} waiting`,
  ].filter(Boolean);
  return rest.join(', ') || 'all active';
}

function Summary({ monitors, counts }) {
  const uptime = average(monitors.map((monitor) => monitor.uptime24h), 2);
  const response = average(monitors.map((monitor) => monitor.averageMs), 0);

  return (
    <section className="grid grid-summary" aria-label="Summary">
      <SummaryCard icon="grid" label="Total monitors" value={monitors.length} note={describeRest(counts)} />
      <SummaryCard
        icon="check" label="Operational" value={counts.operational} status="operational"
        note={uptime == null ? 'no checks yet' : `${formatPercent(uptime)} uptime, ${formatMs(response)} average`}
      />
      <SummaryCard
        icon="warning" label="Degraded" value={counts.degraded} status="degraded"
        note={counts.degraded > 0 ? 'failing or unusual checks' : 'no problems now'}
      />
      <SummaryCard
        icon="cross" label="Down" value={counts.down} status="down"
        note={counts.down > 0 ? 'needs attention' : 'no outages now'}
      />
    </section>
  );
}

function Alerts({ data, monitors, onChange, onCreateIncident }) {
  return (
    <section className="card">
      <div className="row-between">
        <h2>
          Alerts {data?.unread > 0 && <span className="count">{data.unread} unread</span>}
        </h2>
        {data?.unread > 0 && (
          <button
            type="button"
            className="chip"
            onClick={() => onChange('/alerts/read-all', { method: 'POST' }, 'All alerts marked as read.')}
          >
            Mark all as read
          </button>
        )}
      </div>
      {!data && <SkeletonCards count={2} className="grid alerts-loading" height={90} label="Loading alerts" />}
      {data?.alerts.length === 0 && (
        <EmptyState icon="bell" title="No alerts" text="All quiet. Problems will appear here first." />
      )}
      {data?.alerts.length > 0 && (
        <AlertList
          alerts={data.alerts}
          monitors={monitors}
          onCreateIncident={onCreateIncident}
          onFeedback={(id, feedback) =>
            onChange(`/alerts/${id}`, { method: 'PATCH', body: { feedback } }, 'Thank you. Your answer is saved.')
          }
        />
      )}
    </section>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const showToast = useToast();
  const [adding, setAdding] = useState(false);
  const [actionError, setActionError] = useState(null);
  const monitorPoll = usePolling('/monitors', REFRESH_MS);
  const alertPoll = usePolling('/alerts', REFRESH_MS);

  const monitors = monitorPoll.data?.monitors;
  const counts = monitors && countStatuses(monitors);
  const error = actionError || monitorPoll.error || alertPoll.error;

  async function changeAlerts(path, options, message) {
    setActionError(null);
    try {
      await api(path, options);
      await alertPoll.reload();
      showToast(message);
    } catch (err) {
      setActionError(err);
    }
  }

  async function createIncident(id, body) {
    await api(`/alerts/${id}/incident`, { method: 'POST', body });
    await alertPoll.reload();
    showToast('Incident published on your status page.');
  }

  async function showNewMonitor() {
    await monitorPoll.reload();
    showToast('Monitor added. The first check is running.');
  }

  return (
    <div className="container stack">
      <PageHeader
        title={`Hello, ${user.name}`}
        description={counts ? describe(counts) : 'Loading your monitors…'}
      >
        <Link to={`/status/${user.slug}`} className="button button-ghost">View status page</Link>
        <button type="button" className="button" onClick={() => setAdding(true)}>Add monitor</button>
      </PageHeader>
      {error && <p className="form-error" role="alert">{error.message}</p>}

      {monitors && <Summary monitors={monitors} counts={counts} />}
      {!monitors && !error && (
        <SkeletonCards count={4} className="grid grid-summary" height={130} label="Loading summary" />
      )}

      <div className="layout-main">
        <section aria-label="Monitors">
          {!monitors && !error && (
            <SkeletonCards count={4} className="grid grid-two" height={250} label="Loading monitors" />
          )}
          {monitors?.length === 0 && (
            <div className="card">
              <EmptyState
                icon="pulse"
                title="Nothing to watch yet"
                text="Add your first website. The first check runs right away."
              >
                <button type="button" className="button" onClick={() => setAdding(true)}>
                  Add your first monitor
                </button>
              </EmptyState>
            </div>
          )}
          {monitors?.length > 0 && (
            <div className="grid grid-two">
              {monitors.map((monitor, index) => (
                <Reveal key={monitor.id} delay={(index % 2) * 80}>
                  <MonitorCard monitor={monitor} />
                </Reveal>
              ))}
            </div>
          )}
        </section>

        <div className="stack">
          <Alerts
            // Reports offer a choice of monitors, so the list waits for them.
            data={monitors && alertPoll.data}
            monitors={monitors}
            onChange={changeAlerts}
            onCreateIncident={createIncident}
          />
          <EmailAlerts />
        </div>
      </div>

      {adding && <MonitorDialog onClose={() => setAdding(false)} onSaved={showNewMonitor} />}
    </div>
  );
}
