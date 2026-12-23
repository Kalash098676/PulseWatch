import { Alert } from '../models/Alert.js';
import { ApiSchema } from '../models/ApiSchema.js';
import { Check } from '../models/Check.js';
import { Deployment } from '../models/Deployment.js';
import { Incident } from '../models/Incident.js';
import { Maintenance } from '../models/Maintenance.js';
import { Monitor } from '../models/Monitor.js';
import { User } from '../models/User.js';
import { checkUrl } from '../services/checkUrl.js';
import { demo, DEMO_MODES, markDemoDeployment, setDemoMode } from '../services/demo.js';
import { compareDeployment } from '../services/deployCompare.js';
import { toMaintenanceJson } from '../services/maintenance.js';
import { getPublicStatuses, overallStatus } from '../services/publicStatus.js';
import { toHint } from '../services/rootCause.js';
import { toSchemaJson } from '../services/schemaWatch.js';
import { getDailyUptime, getUptime } from '../services/statistics.js';
import { HttpError } from '../utils/httpError.js';
import { validateUrl } from '../utils/validateMonitor.js';
import { validateReport } from '../utils/validateReport.js';
import { toAlertJson } from './alertController.js';
import { toDeploymentJson } from './deploymentController.js';
import { toIncidentHint } from './incidentController.js';

const STATUS_DAYS = 30;
const ANNOUNCE_MS = 14 * 24 * 60 * 60 * 1000; // show maintenance two weeks ahead
const MAX_REPORTS_PER_DAY = 50;
const DEMO_GRAPH_MS = 2 * 60 * 1000;
const DEMO_COMPARE_MS = 60 * 1000;

export async function instantCheck(req, res) {
  const url = validateUrl(req.body?.url);
  const { causeType, ...result } = await checkUrl(url);
  res.json({ url, result: { ...result, hint: toHint(causeType) } });
}

async function findPageOwner(slug) {
  const user = await User.findOne({ slug: String(slug) });
  if (!user) throw new HttpError(404, 'Status page not found.');
  return user;
}

// Visitors see names and uptime, never the URLs or the technical cause.
export async function getStatusPage(req, res) {
  const user = await findPageOwner(req.params.slug);
  const [monitors, incidents] = await Promise.all([
    Monitor.find({ user: user._id }).sort({ createdAt: 1 }),
    Incident.find({ user: user._id }).sort({ startedAt: -1 }).limit(10).populate('monitor', 'name'),
  ]);

  const ids = monitors.map(({ _id }) => _id);
  const [statuses, planned] = await Promise.all([
    getPublicStatuses(monitors),
    Maintenance.find({
      monitor: { $in: ids },
      endsAt: { $gt: new Date() },
      startsAt: { $lt: new Date(Date.now() + ANNOUNCE_MS) },
    })
      .sort({ startsAt: 1 })
      .lean(),
  ]);
  const names = new Map(monitors.map(({ id, name }) => [id, name]));

  const services = await Promise.all(
    monitors.map(async (monitor) => ({
      id: monitor.id,
      name: monitor.name,
      status: statuses.get(monitor.id),
      uptime: (await getUptime(monitor._id, STATUS_DAYS)).uptime,
      days: await getDailyUptime(monitor._id, STATUS_DAYS),
    })),
  );

  res.json({
    owner: user.name,
    overall: overallStatus([...statuses.values()]),
    services,
    maintenance: planned.map((window) => ({
      ...toMaintenanceJson(window),
      service: names.get(String(window.monitor)),
    })),
    incidents: incidents.map((incident) => ({
      id: incident.id,
      service: incident.monitor?.name,
      status: incident.status,
      startedAt: incident.startedAt,
      resolvedAt: incident.resolvedAt,
      updates: incident.updates.map(({ message, createdAt }) => ({ message, createdAt })),
    })),
  });
}

export async function reportProblem(req, res) {
  const user = await findPageOwner(req.params.slug);
  const { message, monitorId, email } = validateReport(req.body);

  const monitor = monitorId ? await Monitor.findOne({ _id: monitorId, user: user._id }) : null;
  if (monitorId && !monitor) {
    const text = 'Choose one of the listed services.';
    throw new HttpError(400, text, { monitorId: text });
  }

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const today = await Alert.countDocuments({
    user: user._id,
    type: 'report',
    createdAt: { $gte: since },
  });
  if (today >= MAX_REPORTS_PER_DAY) {
    throw new HttpError(429, 'This page has received many reports today. The owner knows.');
  }

  await Alert.create({
    user: user._id,
    monitor: monitor?._id,
    type: 'report',
    message: `Visitor report${monitor ? ` for ${monitor.name}` : ''}: ${message}`,
    contactEmail: email || undefined,
  });
  res.status(201).json({ message: 'Thank you. The owner has been told.' });
}

export async function getDemo(req, res) {
  const monitor = await Monitor.findById(demo.monitorId);
  if (!monitor) throw new HttpError(503, 'The simulator is starting. Please try again in a moment.');

  const [checks, alerts, incident, deployment, schema] = await Promise.all([
    Check.find({ monitor: monitor._id, checkedAt: { $gte: new Date(Date.now() - DEMO_GRAPH_MS) } })
      .sort({ checkedAt: -1 })
      .lean(),
    Alert.find({ monitor: monitor._id }).sort({ createdAt: -1 }).limit(6).lean(),
    monitor.openIncident && Incident.findById(monitor.openIncident).lean(),
    Deployment.findOne({ monitor: monitor._id }).sort({ deployedAt: -1 }),
    ApiSchema.findOne({ monitor: monitor._id }),
  ]);

  res.json({
    mode: demo.mode,
    secondsUntilRestore: demo.restoreAt && Math.ceil((demo.restoreAt - Date.now()) / 1000),
    status: monitor.status,
    simulated: true,
    graph: checks.reverse().map((check) => ({
      time: check.checkedAt.getTime(),
      ms: check.responseTimeMs,
      failed: !check.ok,
      anomaly: check.isAnomaly,
    })),
    latest: checks.length
      ? { model: checks.at(-1).anomalyModel, error: checks.at(-1).error }
      : null,
    alerts: alerts.map(toAlertJson),
    incident: incident && {
      cause: incident.cause,
      startedAt: incident.startedAt,
      hint: toIncidentHint(incident),
    },
    schema: toSchemaJson(schema),
    deployment: deployment && {
      ...toDeploymentJson(deployment),
      comparison: await compareDeployment(monitor, deployment, DEMO_COMPARE_MS),
    },
  });
}

export async function deployDemo(req, res) {
  if (!demo.monitorId) throw new HttpError(503, 'The simulator is starting. Please try again in a moment.');
  res.status(201).json({ deployment: toDeploymentJson(await markDemoDeployment()) });
}

export function changeDemo(req, res) {
  const mode = req.body?.mode;
  if (!DEMO_MODES.includes(mode)) throw new HttpError(400, 'Unknown simulator action.');
  setDemoMode(mode);
  res.json({ mode });
}
