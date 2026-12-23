import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import readline from 'node:readline';
import { env } from '../config/env.js';
import { Check } from '../models/Check.js';

const SCRIPT = fileURLToPath(new URL('../../../ml/detector.py', import.meta.url));
const HISTORY_SIZE = 500;
const DEMO_HISTORY_SIZE = 150; // checked every 2 seconds, so load less each time
const ANSWER_TIMEOUT_MS = 15_000;
const RESTART_DELAY_MS = 30_000;

let python = null;
let retryAt = 0;
let nextId = 1;
const waiting = new Map(); // request id -> function that receives the answer

function startPython() {
  const child = spawn(env.pythonPath, [SCRIPT], { stdio: ['pipe', 'pipe', 'inherit'] });

  const stop = (reason) => {
    if (python !== child) return;
    python = null;
    retryAt = Date.now() + RESTART_DELAY_MS;
    console.error(`Anomaly detection stopped (${reason}). Checks continue without it.`);
    for (const answer of waiting.values()) answer(null);
    waiting.clear();
  };
  child.on('error', (err) => stop(err.message));
  child.on('exit', (code) => stop(`exit code ${code}`));
  child.stdin.on('error', () => {}); // the exit handler deals with this

  // One line of JSON on stdout is one answer.
  readline.createInterface({ input: child.stdout }).on('line', (line) => {
    const { id, ...result } = JSON.parse(line);
    waiting.get(id)?.(result);
  });
  return child;
}

// Resolves to null when Python is unavailable, so monitoring keeps working.
export function askPython(history, point) {
  if (!python) {
    if (Date.now() < retryAt) return Promise.resolve(null);
    python = startPython();
  }
  return new Promise((resolve) => {
    const id = nextId++;
    const timer = setTimeout(() => finish(null), ANSWER_TIMEOUT_MS);
    function finish(result) {
      clearTimeout(timer);
      waiting.delete(id);
      if (result?.error) console.error(`Anomaly detection error: ${result.error}`);
      resolve(result?.error ? null : result);
    }
    waiting.set(id, finish);
    python.stdin.write(`${JSON.stringify({ id, history, point })}\n`);
  });
}

const toRow = (check) => [
  check.responseTimeMs,
  check.sizeBytes,
  check.checkedAt.getUTCHours(),
];

// Compares one healthy check with the recent healthy checks of its monitor.
export async function detectAnomaly(monitor, check) {
  const newestFirst = await Check.find({
    monitor: monitor._id,
    useForTraining: true,
    checkedAt: { $gte: monitor.configChangedAt },
  })
    .sort({ checkedAt: -1 })
    .limit(monitor.isDemo ? DEMO_HISTORY_SIZE : HISTORY_SIZE)
    .select('-_id responseTimeMs sizeBytes checkedAt')
    .lean();

  return askPython(newestFirst.reverse().map(toRow), toRow(check));
}
