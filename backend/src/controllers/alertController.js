import mongoose from 'mongoose';
import { Alert } from '../models/Alert.js';
import { Check } from '../models/Check.js';
import { Incident } from '../models/Incident.js';
import { Monitor } from '../models/Monitor.js';
import { HttpError } from '../utils/httpError.js';
import { validateMessage } from '../utils/validateMonitor.js';
import { toIncidentJson } from './incidentController.js';

export const toAlertJson = (alert) => ({
  id: String(alert._id),
  monitorId: alert.monitor && String(alert.monitor),
  type: alert.type,
  message: alert.message,
  read: alert.read,
  feedback: alert.feedback,
  contactEmail: alert.contactEmail,
  incidentId: alert.incident && String(alert.incident),
  createdAt: alert.createdAt,
});

export async function listAlerts(req, res) {
  const user = req.user._id;
  const [alerts, unread] = await Promise.all([
    Alert.find({ user }).sort({ createdAt: -1 }).limit(30).lean(),
    Alert.countDocuments({ user, read: false }),
  ]);
  res.json({ alerts: alerts.map(toAlertJson), unread });
}

export async function markAllRead(req, res) {
  await Alert.updateMany({ user: req.user._id, read: false }, { read: true });
  res.status(204).end();
}

// "False" on an anomaly alert means "this is normal", so those checks become
// training data and the model stops alerting on them. "Real" undoes that.
async function teachModel(alert) {
  const nextAlert = await Alert.findOne({
    monitor: alert.monitor,
    type: 'anomaly',
    startedAt: { $gt: alert.startedAt },
  }).sort({ startedAt: 1 });

  const checkedAt = { $gte: alert.startedAt };
  if (nextAlert) checkedAt.$lt = nextAlert.startedAt;
  await Check.updateMany(
    { monitor: alert.monitor, ok: true, isAnomaly: true, checkedAt },
    { useForTraining: alert.feedback === 'false' },
  );
}

export async function updateAlert(req, res) {
  const { alert } = req;
  const { feedback } = req.body ?? {};
  if (!['real', 'false'].includes(feedback)) {
    throw new HttpError(400, 'Feedback must be "real" or "false".');
  }
  if (!['down', 'anomaly'].includes(alert.type)) {
    throw new HttpError(400, 'This alert does not take feedback.');
  }

  alert.set({ feedback, read: true });
  await alert.save();
  if (alert.type === 'anomaly') await teachModel(alert);
  res.json({ alert: toAlertJson(alert) });
}

// Turns a visitor report into a public incident, with a first update.
export async function createIncidentFromReport(req, res) {
  const { alert, user } = req;
  if (alert.type !== 'report') throw new HttpError(400, 'Only visitor reports can become incidents.');

  const message = validateMessage(req.body?.message);
  const monitorId = req.body?.monitorId;
  const monitor =
    typeof monitorId === 'string' && mongoose.isValidObjectId(monitorId)
      ? await Monitor.findOne({ _id: monitorId, user: user._id })
      : null;
  if (!monitor) {
    const text = 'Choose the affected service.';
    throw new HttpError(400, text, { monitorId: text });
  }

  const incident = new Incident({
    monitor: monitor._id,
    user: user._id,
    source: 'report',
    cause: alert.message,
    startedAt: alert.createdAt,
    updates: [{ message }],
  });
  // Claim the report first, in one step, so a double click cannot make two.
  const claimed = await Alert.updateOne(
    { _id: alert._id, incident: null },
    { incident: incident._id, monitor: monitor._id, read: true },
  );
  if (claimed.modifiedCount === 0) {
    throw new HttpError(409, 'This report already has an incident.');
  }
  await incident.save();
  res.status(201).json({ incident: toIncidentJson(incident) });
}
