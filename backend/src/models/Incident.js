import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const incidentSchema = new mongoose.Schema({
  monitor: { type: ObjectId, ref: 'Monitor', required: true, index: true },
  user: { type: ObjectId, ref: 'User', index: true },
  status: { type: String, enum: ['open', 'resolved'], default: 'open' },
  // 'automatic' incidents are opened and closed by the checks. 'report' ones are
  // opened and closed by the owner, because the checks may not see the problem.
  source: { type: String, enum: ['automatic', 'report'], default: 'automatic' },
  cause: { type: String, required: true },
  // Likely cause, and how many of the failed checks point to it.
  hint: { type: { type: String }, matching: Number, of: Number },
  firstFailureAt: Date, // the incident itself opens at the third failure
  startedAt: { type: Date, required: true },
  resolvedAt: Date,
  // Measured from check to check, see services/downtimeCost.js. More exact than
  // resolvedAt - startedAt, because an incident opens and closes a little late.
  downtimeMs: Number,
  updates: [
    {
      _id: false,
      message: { type: String, required: true },
      createdAt: { type: Date, default: Date.now },
    },
  ],
  expiresAt: Date, // only set for demo incidents
});

incidentSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Incident = mongoose.model('Incident', incidentSchema);
