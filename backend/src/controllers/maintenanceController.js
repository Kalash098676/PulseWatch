import mongoose from 'mongoose';
import { Maintenance } from '../models/Maintenance.js';
import { toMaintenanceJson, windowState } from '../services/maintenance.js';
import { scheduler } from '../services/scheduler.js';
import { HttpError } from '../utils/httpError.js';
import { validateMaintenance } from '../utils/validateMaintenance.js';

const MAX_PLANNED = 20;

export async function listMaintenance(req, res) {
  const windows = await Maintenance.find({ monitor: req.monitor._id }).sort({ startsAt: -1 }).limit(25);
  res.json({ windows: windows.map((window) => toMaintenanceJson(window)) });
}

export async function planMaintenance(req, res) {
  const values = validateMaintenance(req.body);
  const monitor = req.monitor._id;

  const overlap = await Maintenance.exists({
    monitor,
    startsAt: { $lt: values.endsAt },
    endsAt: { $gt: values.startsAt },
  });
  if (overlap) throw new HttpError(409, 'This overlaps with maintenance that is already planned.');
  if ((await Maintenance.countDocuments({ monitor, endsAt: { $gt: new Date() } })) >= MAX_PLANNED) {
    throw new HttpError(400, `You can plan at most ${MAX_PLANNED} maintenance windows.`);
  }

  const window = await Maintenance.create({ ...values, monitor });
  res.status(201).json({ window: toMaintenanceJson(window) });
}

// Cancels upcoming maintenance, or ends active maintenance now. Past windows
// stay as they were, because the uptime was calculated with them.
export async function endMaintenance(req, res) {
  const { windowId } = req.params;
  const window = mongoose.isValidObjectId(windowId)
    ? await Maintenance.findOne({ _id: windowId, monitor: req.monitor._id })
    : null;
  if (!window) throw new HttpError(404, 'Maintenance window not found.');

  const now = new Date();
  const state = windowState(window, now);
  if (state === 'over') throw new HttpError(409, 'This maintenance is already over.');

  if (state === 'upcoming') {
    await window.deleteOne();
  } else {
    window.endsAt = now;
    await window.save();
    if (!req.monitor.paused) scheduler.start(req.monitor); // look at the site right away
  }
  res.status(204).end();
}
