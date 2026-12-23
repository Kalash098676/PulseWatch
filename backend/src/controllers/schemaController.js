import { ApiSchema } from '../models/ApiSchema.js';
import { toSchemaJson } from '../services/schemaWatch.js';
import { HttpError } from '../utils/httpError.js';

export async function getSchema(req, res) {
  if (!req.monitor.schemaCheck) return res.json({ state: 'off', changes: [], fields: [] });
  res.json(toSchemaJson(await ApiSchema.findOne({ monitor: req.monitor._id })));
}

// "This change was intended": the newest response becomes the new baseline.
export async function acceptSchema(req, res) {
  const saved = await ApiSchema.findOne({ monitor: req.monitor._id });
  if (!saved || saved.latest.length === 0) {
    throw new HttpError(409, 'The latest response is not usable JSON, so it cannot be the baseline.');
  }
  saved.set({ baseline: saved.latest, changes: [], streak: 0, acceptedAt: new Date() });
  await saved.save();
  res.json(toSchemaJson(saved));
}
