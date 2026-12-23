import { Monitor } from '../models/Monitor.js';
import { runCheck } from './runCheck.js';

// One setInterval per monitor. `check` is passed in so tests can replace it.
export function createScheduler(check) {
  const timers = new Map(); // monitor id -> interval
  const running = new Set(); // ids whose check has not finished yet

  async function run(id) {
    if (running.has(id)) return; // never two checks at once for one monitor
    running.add(id);
    try {
      await check(id);
    } catch (err) {
      console.error(`Check failed for monitor ${id}: ${err.message}`);
    } finally {
      running.delete(id);
    }
  }

  function stop(id) {
    clearInterval(timers.get(String(id)));
    timers.delete(String(id));
  }

  // Starts, or restarts with new settings, and checks once immediately.
  function start(monitor) {
    const id = String(monitor._id);
    stop(id);
    timers.set(id, setInterval(() => run(id), monitor.intervalSeconds * 1000));
    return run(id);
  }

  return { start, stop };
}

export const scheduler = createScheduler(runCheck);

export async function startAllMonitors() {
  const monitors = await Monitor.find({ paused: false, isDemo: false });
  monitors.forEach((monitor) => scheduler.start(monitor));
  console.log(`Watching ${monitors.length} monitor(s).`);
}
