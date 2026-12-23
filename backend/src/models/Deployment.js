import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const deploymentSchema = new mongoose.Schema({
  monitor: { type: ObjectId, ref: 'Monitor', required: true },
  label: { type: String, required: true }, // for example "v1.4.0"
  deployedAt: { type: Date, required: true },
  expiresAt: Date, // only set for demo deployments
});

deploymentSchema.index({ monitor: 1, deployedAt: -1 });
deploymentSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Deployment = mongoose.model('Deployment', deploymentSchema);
