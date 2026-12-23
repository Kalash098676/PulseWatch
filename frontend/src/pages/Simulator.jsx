import { useState } from 'react';
import { api } from '../api/client.js';
import CauseHint from '../components/CauseHint.jsx';
import DeployComparison from '../components/DeployComparison.jsx';
import EmptyState from '../components/EmptyState.jsx';
import EventLog from '../components/EventLog.jsx';
import Heartbeat from '../components/Heartbeat.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ResponseChart from '../components/ResponseChart.jsx';
import Reveal from '../components/Reveal.jsx';
import SchemaPanel from '../components/SchemaPanel.jsx';
import Section from '../components/Section.jsx';
import SimulatorControls from '../components/SimulatorControls.jsx';
import { SkeletonCards } from '../components/Skeleton.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useEventLog } from '../hooks/useEventLog.js';
import { usePolling } from '../hooks/usePolling.js';
import { formatMs } from '../utils/format.js';

const CHART_HEIGHT = 380;
const MODEL_NAMES = { baseline: 'Baseline', 'isolation-forest': 'Isolation Forest' };

// One sentence about the newest check or the open incident.
function describe({ incident, latest, graph }) {
  if (incident) return `Incident open: ${incident.cause}`;
  if (!latest) return 'Waiting for the first check.';
  if (latest.error) return `Latest check failed: ${latest.error}`;
  const judge = MODEL_NAMES[latest.model];
  return `Latest check: ${formatMs(graph.at(-1).ms)}${judge ? `, judged by ${judge}` : ''}.`;
}

export default function Simulator() {
  const { data: simulation, error, reload } = usePolling('/demo', 1000);
  const [actionError, setActionError] = useState(null);
  const events = useEventLog(simulation);

  async function send(path, body) {
    setActionError(null);
    try {
      await api(path, { method: 'POST', body });
      await reload();
    } catch (err) {
      setActionError(err);
    }
  }

  const alarm = Boolean(simulation) && simulation.status !== 'operational';
  const shownError = actionError || error;

  return (
    <div className="container stack">
      <PageHeader
        title="See an outage unfold, live."
        description="This online store is checked every 2 seconds. Break it and watch PulseWatch notice. All visitors share the store, and it repairs itself after two minutes."
      >
        <Heartbeat alarm={alarm} />
      </PageHeader>
      {shownError && <p className="form-error" role="alert">{shownError.message}</p>}

      {!simulation ? (
        !error && (
          <>
            <SkeletonCards count={1} height={170} label="Loading controls" />
            <SkeletonCards count={1} height={CHART_HEIGHT} label="Loading live graph" />
          </>
        )
      ) : (
        <>
          <SimulatorControls
            mode={simulation.mode}
            secondsUntilRestore={simulation.secondsUntilRestore}
            onMode={(mode) => send('/demo/action', { mode })}
            onDeploy={() => send('/demo/deploy')}
          />

          <div className="layout-main">
            <Reveal>
              <section className={`card ${alarm ? 'card-alarm' : ''}`}>
                <div className="row-between">
                  <h2>Online Store</h2>
                  <span aria-live="polite"><StatusBadge status={simulation.status} /></span>
                </div>
                <p className="muted">{describe(simulation)}</p>
                {simulation.incident?.hint && <CauseHint hint={simulation.incident.hint} />}
                <ResponseChart
                  points={simulation.graph}
                  alarm={alarm}
                  deployments={simulation.deployment ? [simulation.deployment] : []}
                  height={CHART_HEIGHT}
                />
                <p className="tag tag-block">Simulated environment: the store and its history are generated.</p>
              </section>
            </Reveal>
            <Section title="Event log">
              <EventLog events={events} />
            </Section>
          </div>

          <div className="grid grid-two">
            <Section title="Did the deploy change anything?">
              {simulation.deployment ? (
                <DeployComparison comparison={simulation.deployment.comparison} />
              ) : (
                <EmptyState
                  icon="flag"
                  title="No deploy marked"
                  text="Mark a deploy, then slow the store down. PulseWatch compares the minute before with the minute after."
                />
              )}
            </Section>
            <Section title="Are the API fields intact?">
              <SchemaPanel schema={simulation.schema} />
            </Section>
          </div>
        </>
      )}
    </div>
  );
}
