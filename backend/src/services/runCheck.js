import { env } from '../config/env.js';
import { Check } from '../models/Check.js';
import { Incident } from '../models/Incident.js';
import { Monitor } from '../models/Monitor.js';
import { createAlert, DEMO_LIFETIME } from './alerts.js';
import { detectAnomaly } from './anomalyDetector.js';
import { checkCertificate } from './certificate.js';
import { checkUrl } from './checkUrl.js';
import { addDowntime, downtimeOf } from './downtimeCost.js';
import { isInMaintenance } from './maintenance.js';
import { ANOMALIES_TO_ALERT, FAILURES_TO_OPEN, nextState } from './monitorState.js';
import { mostCommonCause, toHint } from './rootCause.js';
import { checkSchema } from './schemaWatch.js';

const CHECK_LIFETIME = 30 * 24 * 60 * 60 * 1000;

export async function closeIncident(monitor, message) {
  await Incident.updateOne(
    { _id: monitor.openIncident },
    { $set: { status: 'resolved', resolvedAt: new Date() }, $push: { updates: { message } } },
  );
  monitor.openIncident = null;
}

async function handleEvent(monitor, event, check) {
  if (event === 'incident-opened') {
    const failures = await Check.find({ monitor: monitor._id })
      .sort({ checkedAt: -1 })
      .limit(FAILURES_TO_OPEN)
      .lean();
    const hint = mostCommonCause(failures.map(({ causeType }) => causeType ?? 'other'));
    const incident = await Incident.create({
      monitor: monitor._id,
      user: monitor.user,
      cause: check.error,
      hint,
      firstFailureAt: failures.at(-1).checkedAt,
      startedAt: check.checkedAt,
      downtimeMs: downtimeOf(
        failures.map((failure) => failure.checkedAt.getTime()),
        monitor.intervalSeconds,
      ),
      expiresAt: monitor.isDemo ? new Date(Date.now() + DEMO_LIFETIME) : undefined,
    });
    monitor.openIncident = incident._id;
    await createAlert(
      monitor,
      'down',
      `${monitor.name} is down. ${check.error} Likely cause: ${toHint(hint.type).label}.`,
    );
  }

  if (event === 'incident-closed') {
    await closeIncident(monitor, 'The service has recovered.');
    await createAlert(monitor, 'recovered', `${monitor.name} has recovered.`);
  }

  if (event === 'anomaly-confirmed') {
    // The first checks of this run were saved before we knew it was a run.
    await Check.updateMany(
      { monitor: monitor._id, isAnomaly: true, checkedAt: { $gte: monitor.anomalySince } },
      { useForTraining: false },
    );
    await createAlert(
      monitor,
      'anomaly',
      `${monitor.name} is behaving unusually: ${ANOMALIES_TO_ALERT} odd checks in a row, ` +
        `the latest took ${check.responseTimeMs} ms.`,
      { startedAt: monitor.anomalySince },
    );
  }
}

// During maintenance a check is only written down. The counters go back to zero,
// so failures from before and after the window never add up to an incident. An
// incident that was already open waits until the window is over.
async function saveMaintenanceCheck(monitor, result, checkedAt) {
  await Check.create({
    ...result,
    monitor: monitor._id,
    checkedAt,
    maintenance: true,
    expiresAt: new Date(checkedAt.getTime() + CHECK_LIFETIME),
  });
  monitor.set({
    lastCheckedAt: checkedAt,
    consecutiveFailures: 0,
    consecutiveSuccesses: 0,
    anomalyStreak: 0,
  });
  await monitor.save();
}

// One full check: request, anomaly score, save, new status, incident, alert.
export async function runCheck(monitorId) {
  const before = await Monitor.findById(monitorId);
  if (!before || before.paused) return;

  const checkedAt = new Date();
  const { json, ...result } = await checkUrl(before.url, {
    expectedText: before.expectedText,
    trustedUrl: before.isDemo ? env.demoTargetUrl : undefined,
    readJson: before.schemaCheck,
  });
  const maintenance = !before.isDemo && (await isInMaintenance(before._id, checkedAt));
  const anomaly =
    result.ok && !maintenance ? await detectAnomaly(before, { ...result, checkedAt }) : null;

  // The owner may have edited, paused or deleted the monitor in the meantime.
  const monitor = await Monitor.findById(monitorId);
  if (!monitor || monitor.paused) return;
  if (monitor.configChangedAt.getTime() !== before.configChangedAt.getTime()) return;

  if (maintenance) {
    await saveMaintenanceCheck(monitor, result, checkedAt);
    return;
  }

  await addDowntime(monitor, checkedAt); // needs the state from before this check

  const isAnomaly = Boolean(anomaly?.isAnomaly);
  const { event, incidentOpen, ...state } = nextState(
    {
      incidentOpen: Boolean(monitor.openIncident),
      consecutiveFailures: monitor.consecutiveFailures,
      consecutiveSuccesses: monitor.consecutiveSuccesses,
      anomalyStreak: monitor.anomalyStreak,
    },
    { ok: result.ok, isAnomaly },
  );
  monitor.set({ ...state, lastCheckedAt: checkedAt });
  if (state.anomalyStreak === 1) monitor.anomalySince = checkedAt;

  const lifetime = monitor.isDemo ? DEMO_LIFETIME : CHECK_LIFETIME;
  const check = await Check.create({
    ...result,
    monitor: monitor._id,
    checkedAt,
    isAnomaly,
    anomalyModel: anomaly?.model,
    anomalyScore: anomaly?.score,
    useForTraining: result.ok && state.anomalyStreak < ANOMALIES_TO_ALERT,
    simulated: monitor.isDemo,
    expiresAt: new Date(checkedAt.getTime() + lifetime),
  });

  await handleEvent(monitor, event, check);
  await monitor.save();

  // Error pages have other fields, so only successful checks are compared.
  if (result.ok && before.schemaCheck && monitor.schemaCheck) await checkSchema(monitor, json);
  if (!monitor.isDemo) await checkCertificate(monitor);
}
