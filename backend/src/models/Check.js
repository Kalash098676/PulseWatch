import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const checkSchema = new mongoose.Schema({
  monitor: { type: ObjectId, ref: 'Monitor', required: true },
  checkedAt: { type: Date, required: true },
  ok: { type: Boolean, required: true },
  statusCode: Number,
  responseTimeMs: Number,
  sizeBytes: Number,
  contentMatch: Boolean, // missing when no expected text is set
  error: String,
  causeType: String, // likely cause of a failure, see services/rootCause.js

  // Made during planned maintenance: shown in the history, counted nowhere.
  maintenance: { type: Boolean, default: false },

  isAnomaly: { type: Boolean, default: false },
  anomalyModel: String, // 'baseline' or 'isolation-forest'
  anomalyScore: Number,

  // Healthy checks teach the ML what "normal" looks like. Confirmed runs of
  // anomalies are left out, unless the owner marks the alert as false.
  useForTraining: { type: Boolean, default: false },
  simulated: { type: Boolean, default: false }, // true for all demo data

  expiresAt: { type: Date, required: true },
});

checkSchema.index({ monitor: 1, checkedAt: -1 });
// MongoDB deletes each document by itself once expiresAt has passed.
checkSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Add this filter to every query that feeds a statistic. $ne also matches the
// checks from before maintenance existed, which do not have the field.
export const COUNTED = { maintenance: { $ne: true } };

export const Check = mongoose.model('Check', checkSchema);
