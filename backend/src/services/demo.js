import { env } from '../config/env.js';
import { ApiSchema } from '../models/ApiSchema.js';
import { Check } from '../models/Check.js';
import { Deployment } from '../models/Deployment.js';
import { Incident } from '../models/Incident.js';
import { Monitor } from '../models/Monitor.js';
import { HttpError } from '../utils/httpError.js';
import { DEMO_LIFETIME } from './alerts.js';
import { scheduler } from './scheduler.js';

const INTERVAL_SECONDS = 2;
const AUTO_RESTORE_MS = 2 * 60 * 1000; // so nobody leaves the demo broken
const DEPLOY_GAP_MS = 30 * 1000; // two deployments too close cannot be compared
const SEED_CHECKS = 120;
const RESPONSE_BYTES = 3243;

export const DEMO_MODES = ['normal', 'slow', 'down', 'wrong', 'fields'];
export const demo = { mode: 'normal', restoreAt: null, monitorId: null };
let restoreTimer;

export function setDemoMode(mode) {
  clearTimeout(restoreTimer);
  demo.mode = mode;
  demo.restoreAt = null;
  if (mode !== 'normal') {
    demo.restoreAt = Date.now() + AUTO_RESTORE_MS;
    restoreTimer = setTimeout(() => setDemoMode('normal'), AUTO_RESTORE_MS);
  }
}

// The JSON of the simulated store. All versions have the same size, so changed
// fields are noticed by the schema detector and not by the size checks.
function storeResponse(product) {
  const body = {
    message: 'All systems normal',
    products: [1, 2, 3].map((id) => ({ id, name: `Product ${id}`, ...product })),
    about: '',
  };
  body.about = '.'.repeat(RESPONSE_BYTES - JSON.stringify(body).length);
  return body;
}
const NORMAL_RESPONSE = storeResponse({ price: 19.99, inStock: true });
const CHANGED_RESPONSE = storeResponse({ price: '19.99' }); // text price, no inStock

// Every visitor shares the demo, so a new mark needs some distance to the last.
export async function markDemoDeployment() {
  const recent = await Deployment.exists({
    monitor: demo.monitorId,
    deployedAt: { $gt: new Date(Date.now() - DEPLOY_GAP_MS) },
  });
  if (recent) {
    throw new HttpError(409, 'A deploy was marked moments ago. Wait 30 seconds before the next one.');
  }
  return Deployment.create({
    monitor: demo.monitorId,
    label: 'New store version',
    deployedAt: new Date(),
    expiresAt: new Date(Date.now() + DEMO_LIFETIME),
  });
}

// The fake website that the demo monitor watches.
export async function serveDemoTarget(req, res) {
  const { mode } = demo;
  const delay = 60 + Math.random() * 60 + (mode === 'slow' ? 1100 : 0);
  await new Promise((resolve) => setTimeout(resolve, delay));

  if (mode === 'down') return res.status(503).send('Service unavailable');
  if (mode === 'wrong') return res.json({ message: 'Unexpected content' });
  res.json(mode === 'fields' ? CHANGED_RESPONSE : NORMAL_RESPONSE);
}

// Gives the demo enough simulated history for the Isolation Forest to start.
async function seedHistory(monitor) {
  const existing = await Check.countDocuments({ monitor: monitor._id, useForTraining: true });
  if (existing >= SEED_CHECKS) return;

  const now = Date.now();
  await Check.insertMany(
    Array.from({ length: SEED_CHECKS }, (_, index) => ({
      monitor: monitor._id,
      checkedAt: new Date(now - (SEED_CHECKS - index) * INTERVAL_SECONDS * 1000),
      ok: true,
      statusCode: 200,
      responseTimeMs: Math.round(65 + Math.random() * 70),
      sizeBytes: RESPONSE_BYTES,
      contentMatch: true,
      useForTraining: true,
      simulated: true,
      expiresAt: new Date(now + DEMO_LIFETIME),
    })),
  );
}

export async function startDemo() {
  const monitor = await Monitor.findOneAndUpdate(
    { isDemo: true },
    {
      name: 'Online Store',
      url: env.demoTargetUrl,
      intervalSeconds: INTERVAL_SECONDS,
      expectedText: 'All systems normal',
      schemaCheck: true,
      paused: false,
      status: 'operational',
      consecutiveFailures: 0,
      consecutiveSuccesses: 0,
      anomalyStreak: 0,
      openIncident: null,
      configChangedAt: new Date(0),
    },
    { upsert: true, returnDocument: 'after' },
  );
  // Left open if the server stopped while the demo was broken.
  await Incident.updateMany(
    { monitor: monitor._id, status: 'open' },
    { status: 'resolved', resolvedAt: new Date() },
  );
  await ApiSchema.deleteOne({ monitor: monitor._id }); // the first check saves a new baseline
  await seedHistory(monitor);
  demo.monitorId = monitor._id;
  scheduler.start(monitor);
}
