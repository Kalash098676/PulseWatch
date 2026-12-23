import mongoose from 'mongoose';
import { Incident } from '../models/Incident.js';
import { Monitor } from '../models/Monitor.js';
import { buildReport, isTimeZone } from '../services/incidentReport.js';
import { toHint } from '../services/rootCause.js';
import { HttpError } from '../utils/httpError.js';
import { validateMessage } from '../utils/validateMonitor.js';

// Incidents made from a report, and older ones, have no hint.
export const toIncidentHint = ({ hint }) =>
  hint?.type ? { ...toHint(hint.type), matching: hint.matching, of: hint.of } : undefined;

export const toIncidentJson = (incident) => ({
  id: String(incident._id),
  monitor: incident.monitor?.name
    ? { id: String(incident.monitor._id), name: incident.monitor.name }
    : undefined,
  status: incident.status,
  source: incident.source,
  cause: incident.cause,
  hint: toIncidentHint(incident),
  startedAt: incident.startedAt,
  resolvedAt: incident.resolvedAt,
  updates: incident.updates.map(({ message, createdAt }) => ({ message, createdAt })),
});

export async function listIncidents(req, res) {
  const filter = { user: req.user._id };
  if (mongoose.isValidObjectId(req.query.monitor)) filter.monitor = String(req.query.monitor);

  const incidents = await Incident.find(filter)
    .sort({ startedAt: -1 })
    .limit(20)
    .populate('monitor', 'name');
  res.json({ incidents: incidents.map(toIncidentJson) });
}

// The browser sends its time zone, because the server may be in another one.
export async function getReport(req, res) {
  const { incident } = req;
  const timeZone = isTimeZone(req.query.timeZone) ? req.query.timeZone : 'UTC';
  const monitor = await Monitor.findById(incident.monitor);
  if (!monitor) throw new HttpError(404, 'Monitor not found.');

  res.json({
    fileName: `incident-report-${incident.startedAt.toISOString().slice(0, 10)}.md`,
    text: buildReport({ incident, monitor, timeZone, now: Date.now() }),
  });
}

export async function addIncidentUpdate(req, res) {
  const message = validateMessage(req.body?.message);
  req.incident.updates.push({ message });
  await req.incident.save();
  res.status(201).json({ incident: toIncidentJson(req.incident) });
}

// Only for incidents made from a report. Automatic ones close by themselves.
export async function resolveIncident(req, res) {
  const { incident } = req;
  if (req.body?.status !== 'resolved') {
    throw new HttpError(400, 'Status can only be changed to "resolved".');
  }
  if (incident.source !== 'report') {
    throw new HttpError(400, 'This incident closes by itself after two successful checks.');
  }
  if (incident.status === 'resolved') throw new HttpError(409, 'This incident is already resolved.');

  incident.set({ status: 'resolved', resolvedAt: new Date() });
  incident.updates.push({ message: 'This problem has been resolved.' });
  await incident.save();
  res.json({ incident: toIncidentJson(incident) });
}
