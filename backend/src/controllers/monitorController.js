import { Alert } from '../models/Alert.js';
import { ApiSchema } from '../models/ApiSchema.js';
import { Certificate } from '../models/Certificate.js';
import { Check, COUNTED } from '../models/Check.js';
import { Deployment } from '../models/Deployment.js';
import { Incident } from '../models/Incident.js';
import { Maintenance } from '../models/Maintenance.js';
import { Monitor } from '../models/Monitor.js';
import { toCertificateJson } from '../services/certificate.js';
import { getDowntimeCost } from '../services/downtimeCost.js';
import { forecastMonitor } from '../services/forecast.js';
import { healthScore } from '../services/healthScore.js';
import { findActiveWindows } from '../services/maintenance.js';
import { toHint } from '../services/rootCause.js';
import { closeIncident } from '../services/runCheck.js';
import { scheduler } from '../services/scheduler.js';
import { getGraph, getUptime, RANGES } from '../services/statistics.js';
import { HttpError } from '../utils/httpError.js';
import { validateMonitor } from '../utils/validateMonitor.js';

const MAX_MONITORS = 20;
const TRAINING_GOAL = 100; // same as FOREST_MINIMUM in ml/models.py

// `maintenance` is the window that is active now, if there is one.
export const toMonitorJson = (monitor, maintenance = null) => ({
  id: monitor.id,
  name: monitor.name,
  url: monitor.url,
  intervalSeconds: monitor.intervalSeconds,
  expectedText: monitor.expectedText,
  responseLimitMs: monitor.responseLimitMs,
  costPerMinute: monitor.costPerMinute,
  currency: monitor.currency,
  schemaCheck: monitor.schemaCheck,
  paused: monitor.paused,
  status: monitor.status,
  maintenance,
  lastCheckedAt: monitor.lastCheckedAt,
});

export const toCheckJson = (check) => ({
  id: String(check._id),
  checkedAt: check.checkedAt,
  ok: check.ok,
  statusCode: check.statusCode,
  responseTimeMs: check.responseTimeMs,
  sizeBytes: check.sizeBytes,
  contentMatch: check.contentMatch,
  error: check.error,
  likelyCause: toHint(check.causeType)?.label,
  maintenance: check.maintenance,
  isAnomaly: check.isAnomaly,
  anomalyModel: check.anomalyModel,
  simulated: check.simulated,
});

async function addSummary(monitor, maintenance) {
  const [day, recent] = await Promise.all([
    getUptime(monitor._id, 1),
    Check.find({ monitor: monitor._id, ...COUNTED })
      .sort({ checkedAt: -1 })
      .limit(30)
      .select('responseTimeMs ok isAnomaly')
      .lean(),
  ]);
  return {
    ...toMonitorJson(monitor, maintenance),
    uptime24h: day.uptime,
    averageMs: day.averageMs,
    health: healthScore({ ...day, limitMs: monitor.responseLimitMs }),
    recent: recent
      .reverse()
      .map((check) => ({ ms: check.responseTimeMs, bad: !check.ok || check.isAnomaly })),
  };
}

export async function listMonitors(req, res) {
  const monitors = await Monitor.find({ user: req.user._id }).sort({ createdAt: 1 });
  const active = await findActiveWindows(monitors.map(({ _id }) => _id));
  res.json({
    monitors: await Promise.all(
      monitors.map((monitor) => addSummary(monitor, active.get(monitor.id))),
    ),
  });
}

export async function createMonitor(req, res) {
  const values = validateMonitor(req.body);
  if ((await Monitor.countDocuments({ user: req.user._id })) >= MAX_MONITORS) {
    throw new HttpError(400, `You can have at most ${MAX_MONITORS} monitors.`);
  }
  const monitor = await Monitor.create({ ...values, user: req.user._id });
  scheduler.start(monitor);
  res.status(201).json({ monitor: toMonitorJson(monitor) });
}

async function sendMonitor(res, monitor) {
  const active = await findActiveWindows([monitor._id]);
  res.json({ monitor: toMonitorJson(monitor, active.get(monitor.id)) });
}

export async function getMonitor(req, res) {
  await sendMonitor(res, req.monitor);
}

export async function updateMonitor(req, res) {
  const { monitor } = req;
  monitor.set(validateMonitor(req.body, { partial: true }));

  // Another page has other fields. Switching off also forgets the baseline.
  if (monitor.isModified('url') || monitor.isModified('schemaCheck')) {
    await ApiSchema.deleteOne({ monitor: monitor._id });
  }
  // A different page or rule means the old state no longer applies.
  if (monitor.isModified('url') || monitor.isModified('expectedText')) {
    if (monitor.openIncident) await closeIncident(monitor, 'Closed: the monitor settings changed.');
    monitor.set({
      status: 'pending',
      consecutiveFailures: 0,
      consecutiveSuccesses: 0,
      anomalyStreak: 0,
      configChangedAt: new Date(),
    });
  }
  await monitor.save();

  if (monitor.paused) scheduler.stop(monitor._id);
  else scheduler.start(monitor);
  await sendMonitor(res, monitor);
}

export async function deleteMonitor(req, res) {
  const { _id } = req.monitor;
  scheduler.stop(_id);
  await req.monitor.deleteOne();
  await Promise.all(
    [Check, Incident, Alert, Deployment, ApiSchema, Certificate, Maintenance].map((Model) =>
      Model.deleteMany({ monitor: _id }),
    ),
  );
  res.status(204).end();
}

export async function getChecks(req, res) {
  const checks = await Check.find({ monitor: req.monitor._id })
    .sort({ checkedAt: -1 })
    .limit(50)
    .lean();
  res.json({ checks: checks.map(toCheckJson) });
}

export async function getForecast(req, res) {
  res.json(await forecastMonitor(req.monitor));
}

export async function getCertificate(req, res) {
  const saved = await Certificate.findOne({ monitor: req.monitor._id });
  res.json(toCertificateJson(req.monitor, saved));
}

export async function getCost(req, res) {
  res.json(await getDowntimeCost(req.monitor));
}

export async function getStats(req, res) {
  const range = Object.hasOwn(RANGES, req.query.range) ? RANGES[req.query.range] : RANGES['24h'];
  const { _id, configChangedAt, responseLimitMs } = req.monitor;

  const [day, week, month, graph, learned] = await Promise.all([
    getUptime(_id, 1),
    getUptime(_id, 7),
    getUptime(_id, 30),
    getGraph(_id, range),
    Check.countDocuments({
      monitor: _id,
      useForTraining: true,
      checkedAt: { $gte: configChangedAt },
    }).limit(TRAINING_GOAL),
  ]);
  res.json({
    uptime: { day: day.uptime, week: week.uptime, month: month.uptime },
    averageMs: day.averageMs,
    health: healthScore({ ...day, limitMs: responseLimitMs }),
    graph,
    learning: { checks: learned, needed: TRAINING_GOAL },
  });
}
