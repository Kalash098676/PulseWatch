import mongoose from 'mongoose';
import { Deployment } from '../models/Deployment.js';
import { COMPARE_WINDOWS, compareDeployment } from '../services/deployCompare.js';
import { HttpError } from '../utils/httpError.js';
import { validateMessage } from '../utils/validateMonitor.js';

export const toDeploymentJson = (deployment) => ({
  id: String(deployment._id),
  label: deployment.label,
  deployedAt: deployment.deployedAt,
});

export async function listDeployments(req, res) {
  const deployments = await Deployment.find({ monitor: req.monitor._id })
    .sort({ deployedAt: -1 })
    .limit(10);
  res.json({ deployments: deployments.map(toDeploymentJson) });
}

export async function markDeployment(req, res) {
  const label = validateMessage(req.body?.label, 60);
  const deployment = await Deployment.create({
    monitor: req.monitor._id,
    label,
    deployedAt: new Date(),
  });
  res.status(201).json({ deployment: toDeploymentJson(deployment) });
}

// req.monitor already belongs to the user, so searching inside it is enough to
// keep other people's deployments out of reach.
async function findDeployment(req) {
  const { deploymentId } = req.params;
  const deployment = mongoose.isValidObjectId(deploymentId)
    ? await Deployment.findOne({ _id: deploymentId, monitor: req.monitor._id })
    : null;
  if (!deployment) throw new HttpError(404, 'Deployment not found.');
  return deployment;
}

export async function getComparison(req, res) {
  const deployment = await findDeployment(req);
  const requested = Object.hasOwn(COMPARE_WINDOWS, req.query.window)
    ? COMPARE_WINDOWS[req.query.window]
    : COMPARE_WINDOWS['1h'];
  res.json({
    deployment: toDeploymentJson(deployment),
    ...(await compareDeployment(req.monitor, deployment, requested)),
  });
}

export async function deleteDeployment(req, res) {
  const deployment = await findDeployment(req);
  await deployment.deleteOne();
  res.status(204).end();
}
