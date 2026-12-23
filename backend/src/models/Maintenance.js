import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

// A planned period in which failures of one monitor are expected.
const maintenanceSchema = new mongoose.Schema({
  monitor: { type: ObjectId, ref: 'Monitor', required: true },
  startsAt: { type: Date, required: true },
  endsAt: { type: Date, required: true },
  note: { type: String, default: '' }, // shown on the public status page
});

maintenanceSchema.index({ monitor: 1, endsAt: -1 });

export const Maintenance = mongoose.model('Maintenance', maintenanceSchema);
