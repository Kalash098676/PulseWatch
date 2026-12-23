export const FAILURES_TO_OPEN = 3;
export const SUCCESSES_TO_CLOSE = 2;
export const ANOMALIES_TO_ALERT = 3;

// Decides what one new check means. It is a pure function (no database, no
// clock), which makes the most important rules of the app easy to test.
export function nextState(state, { ok, isAnomaly }) {
  const consecutiveFailures = ok ? 0 : state.consecutiveFailures + 1;
  const consecutiveSuccesses = ok ? state.consecutiveSuccesses + 1 : 0;
  const anomalyStreak = ok && isAnomaly ? state.anomalyStreak + 1 : 0;

  let incidentOpen = state.incidentOpen;
  let event = null;
  if (!incidentOpen && consecutiveFailures >= FAILURES_TO_OPEN) {
    incidentOpen = true;
    event = 'incident-opened';
  } else if (incidentOpen && consecutiveSuccesses >= SUCCESSES_TO_CLOSE) {
    incidentOpen = false;
    event = 'incident-closed';
  } else if (anomalyStreak === ANOMALIES_TO_ALERT) {
    event = 'anomaly-confirmed';
  }

  let status = 'operational';
  if (incidentOpen && !ok) status = 'down';
  // Degraded: recovering, starting to fail, or working but behaving unusually.
  else if (incidentOpen || !ok || anomalyStreak >= ANOMALIES_TO_ALERT) status = 'degraded';

  return { status, event, incidentOpen, consecutiveFailures, consecutiveSuccesses, anomalyStreak };
}
