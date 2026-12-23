// Run:  npm run compare-models
// Reads the real checks (it changes nothing in the database) and lets
// ml/evaluate_real.py replay them. Names and addresses are not passed on.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { Alert } from '../src/models/Alert.js';
import { Check } from '../src/models/Check.js';
import { Monitor } from '../src/models/Monitor.js';

const SCRIPT = fileURLToPath(new URL('../../ml/evaluate_real.py', import.meta.url));

async function readMonitor(monitor) {
  // Older checks belong to other settings, so the live app ignores them too.
  const since = { $gte: monitor.configChangedAt };
  const [checks, alerts] = await Promise.all([
    Check.find({
      monitor: monitor._id,
      checkedAt: since,
      simulated: { $ne: true },
      maintenance: { $ne: true },
    })
      .sort({ checkedAt: 1 })
      .select('-_id checkedAt ok responseTimeMs sizeBytes isAnomaly useForTraining')
      .lean(),
    Alert.find({ monitor: monitor._id, type: 'anomaly', startedAt: since })
      .select('-_id startedAt feedback')
      .lean(),
  ]);
  return {
    checks: checks.map((check) => ({
      time: check.checkedAt.getTime(),
      point: [check.responseTimeMs, check.sizeBytes, check.checkedAt.getUTCHours()],
      ok: check.ok,
      unusual: check.isAnomaly,
      training: check.useForTraining,
    })),
    alerts: alerts.map(({ startedAt, feedback }) => ({ start: startedAt.getTime(), feedback })),
  };
}

await connectDatabase();
const monitors = await Monitor.find({ isDemo: { $ne: true } }).select('configChangedAt').lean();
const data = [];
for (const monitor of monitors) data.push(await readMonitor(monitor));
await mongoose.disconnect();

const python = spawn(env.pythonPath, [SCRIPT], { stdio: ['pipe', 'inherit', 'inherit'] });
python.on('error', (err) => {
  console.error(`Could not start Python: ${err.message}`);
  process.exitCode = 1;
});
python.on('exit', (code) => {
  process.exitCode = code ?? 1;
});
python.stdin.on('error', () => {}); // the handlers above report the problem
python.stdin.end(JSON.stringify(data));
