import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const alertSchema = new mongoose.Schema({
  user: { type: ObjectId, ref: 'User' },
  monitor: { type: ObjectId, ref: 'Monitor', index: true },
  type: {
    type: String,
    enum: ['down', 'recovered', 'anomaly', 'report', 'schema', 'certificate'],
    required: true,
  },
  message: { type: String, required: true },
  read: { type: Boolean, default: false },
  feedback: { type: String, enum: ['real', 'false', null], default: null },
  contactEmail: String, // reports: optional, only shown to the owner
  incident: { type: ObjectId, ref: 'Incident', default: null }, // reports: incident made from it
  startedAt: Date, // anomaly alerts: time of the first unusual check
  createdAt: { type: Date, default: Date.now },
  expiresAt: Date, // only set for demo alerts
});

alertSchema.index({ user: 1, createdAt: -1 });
alertSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Alert = mongoose.model('Alert', alertSchema);
