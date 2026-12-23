import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const monitorSchema = new mongoose.Schema(
  {
    // Empty only for the public demo monitor, which belongs to nobody.
    user: { type: ObjectId, ref: 'User', index: true },
    isDemo: { type: Boolean, default: false },

    name: { type: String, required: true },
    url: { type: String, required: true },
    intervalSeconds: { type: Number, required: true },
    expectedText: { type: String, default: '' },
    responseLimitMs: { type: Number, default: 1000 }, // used by the slowdown forecast
    costPerMinute: { type: Number, default: 0 }, // loss while down, 0 = not set
    currency: { type: String, default: 'USD' },
    schemaCheck: { type: Boolean, default: false }, // watch the fields of a JSON API
    paused: { type: Boolean, default: false },

    // Current state, updated after every check (see services/monitorState.js).
    status: {
      type: String,
      enum: ['pending', 'operational', 'degraded', 'down'],
      default: 'pending',
    },
    lastCheckedAt: Date,
    consecutiveFailures: { type: Number, default: 0 },
    consecutiveSuccesses: { type: Number, default: 0 },
    anomalyStreak: { type: Number, default: 0 },
    anomalySince: Date,
    openIncident: { type: ObjectId, ref: 'Incident', default: null },

    // Older checks describe a different page, so the ML ignores them.
    configChangedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export const Monitor = mongoose.model('Monitor', monitorSchema);
