import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../api/client.js';
import BadgePanel from '../components/BadgePanel.jsx';
import CertificatePanel from '../components/CertificatePanel.jsx';
import CheckHistory from '../components/CheckHistory.jsx';
import DeploymentPanel from '../components/DeploymentPanel.jsx';
import DowntimeCost from '../components/DowntimeCost.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ForecastPanel from '../components/ForecastPanel.jsx';
import HealthScore from '../components/HealthScore.jsx';
import IncidentList from '../components/IncidentList.jsx';
import IncidentReport from '../components/IncidentReport.jsx';
import MaintenancePanel from '../components/MaintenancePanel.jsx';
import MessageForm from '../components/MessageForm.jsx';
import MonitorDialog from '../components/MonitorDialog.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ResponseChart from '../components/ResponseChart.jsx';
import SchemaPanel from '../components/SchemaPanel.jsx';
import Section from '../components/Section.jsx';
import SectionLinks from '../components/SectionLinks.jsx';
import { SkeletonCards } from '../components/Skeleton.jsx';
import StatTile from '../components/StatTile.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { usePolling } from '../hooks/usePolling.js';
import { timeAgo } from '../utils/format.js';
import { shownStatus } from '../utils/status.js';

const REFRESH_MS = 10_000;
const CHART_HEIGHT = 360;
const RANGES = [['1h', 'Last hour'], ['24h', 'Last 24 hours'], ['7d', 'Last 7 days']];
const LINKS = [
  ['graph', 'Graph'], ['incidents', 'Incidents'], ['health', 'Health'], ['forecast', 'Forecast'],
  ['certificate', 'SSL'], ['cost', 'Cost'], ['maintenance', 'Maintenance'],
  ['deployments', 'Deployments'], ['fields', 'API fields'], ['badge', 'Badge'], ['checks', 'Checks'],
];

function Learning({ checks, needed }) {
  return (
    <p className="muted">
      {checks >= needed
        ? 'Anomaly detection: Isolation Forest and baseline are both active.'
        : `Anomaly detection: baseline only. The Isolation Forest starts after ${needed} healthy checks (${checks} so far).`}
    </p>
  );
}

function RangeButtons({ range, onChange }) {
  return (
    <div className="button-row" role="group" aria-label="Time range">
      {RANGES.map(([value, label]) => (
        <button
          key={value}
          type="button"
          className="chip"
          aria-pressed={range === value}
          onClick={() => onChange(value)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

// Shown until the monitor is loaded, or when it does not exist.
function Unavailable({ error }) {
  return (
    <div className="container stack">
      <Link to="/dashboard">← Dashboard</Link>
      {error ? (
        <div className="card">
          <EmptyState icon="warning" title="This monitor cannot be shown" text={error.message}>
            <Link to="/dashboard" className="button">Back to the dashboard</Link>
          </EmptyState>
        </div>
      ) : (
        <>
          <SkeletonCards count={1} height={110} label="Loading monitor" />
          <SkeletonCards count={4} className="grid grid-stats" height={110} label="Loading statistics" />
          <SkeletonCards count={1} height={CHART_HEIGHT} label="Loading graph" />
        </>
      )}
    </div>
  );
}

export default function MonitorDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const showToast = useToast();
  const [range, setRange] = useState('24h');
  const [editing, setEditing] = useState(false);
  const [actionError, setActionError] = useState(null);

  const monitorPoll = usePolling(`/monitors/${id}`, REFRESH_MS);
  const statsPoll = usePolling(`/monitors/${id}/stats?range=${range}`, REFRESH_MS);
  const checksPoll = usePolling(`/monitors/${id}/checks`, REFRESH_MS);
  const incidentPoll = usePolling(`/incidents?monitor=${id}`, REFRESH_MS);
  const deployPoll = usePolling(`/monitors/${id}/deployments`, REFRESH_MS);
  const forecastPoll = usePolling(`/monitors/${id}/forecast`, 60_000);
  const certificatePoll = usePolling(`/monitors/${id}/certificate`, REFRESH_MS);
  const costPoll = usePolling(`/monitors/${id}/cost`, REFRESH_MS);
  const maintenancePoll = usePolling(`/monitors/${id}/maintenance`, REFRESH_MS);
  const schemaPoll = usePolling(`/monitors/${id}/schema`, REFRESH_MS);

  const monitor = monitorPoll.data?.monitor;
  const stats = statsPoll.data;
  const incidents = incidentPoll.data?.incidents;
  if (!monitor) return <Unavailable error={monitorPoll.error} />;

  // Runs an action of a button outside a form and shows its error on the page.
  async function run(action) {
    setActionError(null);
    try {
      await action();
    } catch (err) {
      setActionError(err);
    }
  }

  async function showSaved() {
    const polls = [monitorPoll, schemaPoll, certificatePoll, costPoll, forecastPoll, statsPoll];
    await Promise.all(polls.map((poll) => poll.reload()));
    showToast('Changes saved.');
  }

  const togglePause = () =>
    run(async () => {
      await api(`/monitors/${id}`, { method: 'PATCH', body: { paused: !monitor.paused } });
      await monitorPoll.reload();
      showToast(monitor.paused ? 'Checks resumed.' : 'Checks paused.');
    });

  const remove = () => {
    if (!window.confirm(`Delete "${monitor.name}" and all of its history?`)) return;
    run(async () => {
      await api(`/monitors/${id}`, { method: 'DELETE' });
      showToast(`${monitor.name} deleted.`);
      navigate('/dashboard');
    });
  };

  const resolve = (incidentId) =>
    run(async () => {
      await api(`/incidents/${incidentId}`, { method: 'PATCH', body: { status: 'resolved' } });
      await incidentPoll.reload();
      showToast('Incident resolved.');
    });

  // The two functions below are used by forms, which show their own errors.
  async function postUpdate(incidentId, message) {
    await api(`/incidents/${incidentId}/updates`, { method: 'POST', body: { message } });
    await incidentPoll.reload();
    showToast('Update posted on your status page.');
  }

  async function acceptSchema() {
    await api(`/monitors/${id}/schema/accept`, { method: 'POST' });
    await schemaPoll.reload();
    showToast('New baseline saved.');
  }

  const status = shownStatus(monitor);
  const error = actionError || monitorPoll.error;

  return (
    <div className="container stack">
      <Link to="/dashboard">← Dashboard</Link>
      <PageHeader
        title={monitor.name}
        status={<StatusBadge status={status} />}
        description={
          <>
            <a href={monitor.url} target="_blank" rel="noreferrer" className="break-word">{monitor.url}</a>
            {monitor.lastCheckedAt && ` · checked ${timeAgo(monitor.lastCheckedAt)}`}
          </>
        }
      >
        <button type="button" className="button" onClick={() => setEditing(true)}>Edit</button>
        <button type="button" className="button button-ghost" onClick={togglePause}>
          {monitor.paused ? 'Resume' : 'Pause'}
        </button>
        <button type="button" className="button button-danger" onClick={remove}>Delete</button>
      </PageHeader>
      {error && <p className="form-error" role="alert">{error.message}</p>}

      <div className="grid grid-stats">
        <StatTile label="Uptime, 24 hours" value={stats?.uptime.day} decimals={2} suffix="%" />
        <StatTile label="Uptime, 7 days" value={stats?.uptime.week} decimals={2} suffix="%" />
        <StatTile label="Uptime, 30 days" value={stats?.uptime.month} decimals={2} suffix="%" />
        <StatTile label="Average response, 24 hours" value={stats?.averageMs} suffix=" ms" />
      </div>
      <SectionLinks links={LINKS} />

      <Section
        id="graph"
        title="Response time"
        action={<RangeButtons range={range} onChange={setRange} />}
        loading={!stats}
      >
        <Learning {...stats?.learning} />
        <ResponseChart
          points={stats?.graph ?? []}
          alarm={status === 'down'}
          deployments={deployPoll.data?.deployments}
          height={CHART_HEIGHT}
        />
      </Section>

      <Section id="incidents" title="Incidents" loading={!incidents}>
        {incidents?.length === 0 ? (
          <EmptyState
            icon="check"
            title="No incidents"
            text="An incident opens here after three failed checks in a row."
          />
        ) : (
          <IncidentList
            incidents={incidents ?? []}
            renderActions={(incident) => (
              <>
                <MessageForm
                  id={`update-${incident.id}`}
                  label="Post an update (shown on your public status page)"
                  buttonLabel="Post update"
                  maxLength={500}
                  onSend={(message) => postUpdate(incident.id, message)}
                />
                <div className="button-row">
                  <IncidentReport incidentId={incident.id} />
                  {incident.source === 'report' && incident.status === 'open' && (
                    <button type="button" className="chip" onClick={() => resolve(incident.id)}>
                      Mark as resolved
                    </button>
                  )}
                </div>
              </>
            )}
          />
        )}
      </Section>

      <Section id="health" title="Health score" loading={!stats}>
        <HealthScore health={stats?.health} />
      </Section>

      <Section id="forecast" title="Slowdown forecast" loading={!forecastPoll.data}>
        <ForecastPanel forecast={forecastPoll.data} />
      </Section>

      <div className="grid grid-two">
        <Section id="certificate" title="SSL certificate" loading={!certificatePoll.data}>
          <CertificatePanel certificate={certificatePoll.data} />
        </Section>
        <Section id="cost" title="Downtime cost" loading={!costPoll.data}>
          <DowntimeCost cost={costPoll.data} />
        </Section>
      </div>

      <Section id="maintenance" title="Maintenance" loading={!maintenancePoll.data}>
        <MaintenancePanel
          monitorId={id}
          windows={maintenancePoll.data?.windows}
          onChange={() => Promise.all([maintenancePoll.reload(), monitorPoll.reload()])}
        />
      </Section>

      <Section id="deployments" title="Compare a deployment" loading={!deployPoll.data}>
        <DeploymentPanel
          monitorId={id}
          deployments={deployPoll.data?.deployments}
          onChange={deployPoll.reload}
        />
      </Section>

      <Section id="fields" title="API fields" loading={!schemaPoll.data}>
        <SchemaPanel schema={schemaPoll.data} onAccept={acceptSchema} />
      </Section>

      <Section id="badge" title="Status badge">
        <BadgePanel slug={user.slug} monitor={monitor} />
      </Section>

      <Section id="checks" title="Latest checks" loading={!checksPoll.data}>
        <CheckHistory checks={checksPoll.data?.checks} />
      </Section>

      {editing && (
        <MonitorDialog monitor={monitor} onClose={() => setEditing(false)} onSaved={showSaved} />
      )}
    </div>
  );
}
