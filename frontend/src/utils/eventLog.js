// Turns the live data of the simulator into a list of events. Each event has a
// fixed `id`, so the same event is recognised in the next answer.
const MAX_EVENTS = 40;

const MODE_EVENTS = {
  slow: 'Slow responses switched on',
  down: 'The store was taken down',
  wrong: 'The store now returns wrong data',
  fields: 'The API fields were changed',
  normal: 'The store was restored',
};
const ALERT_TONES = { down: 'bad', recovered: 'good', anomaly: 'warning', schema: 'warning' };

// Only the first check of a run, or an outage would fill the whole log.
function checkEvents(graph) {
  return graph.flatMap((point, index) => {
    const previous = graph[index - 1];
    if (!previous) return []; // the run may have started before this point
    if (point.failed && !previous.failed) {
      return [{ id: `failed-${point.time}`, time: point.time, kind: 'Check', tone: 'bad', text: 'A check failed' }];
    }
    if (point.anomaly && !previous.anomaly) {
      return [{
        id: `unusual-${point.time}`,
        time: point.time,
        kind: 'Check',
        tone: 'warning',
        text: `A check looked unusual (${point.ms.toLocaleString()} ms)`,
      }];
    }
    return [];
  });
}

// `previous` is the last { mode, receivedAt } the page saw, or null at first.
// The server does not say when a control was used, only that the mode is now
// different. It happened after the previous answer, so that time is used: a
// control is then never listed after the failed check that it caused.
export function readEvents(simulation, previous) {
  const events = checkEvents(simulation.graph);
  for (const { id, type, message, createdAt } of simulation.alerts) {
    events.push({
      id,
      time: new Date(createdAt).getTime(),
      kind: 'Alert',
      tone: ALERT_TONES[type] ?? 'info',
      text: message,
    });
  }
  if (simulation.deployment) {
    const { id, label, deployedAt } = simulation.deployment;
    events.push({ id, time: new Date(deployedAt).getTime(), kind: 'Deploy', tone: 'info', text: `${label} deployed` });
  }
  if (previous && previous.mode !== simulation.mode) {
    events.push({
      id: `mode-${previous.receivedAt}`,
      time: previous.receivedAt,
      kind: 'Control',
      tone: 'info',
      text: MODE_EVENTS[simulation.mode],
    });
  }
  return events;
}

// Adds the events that are not in the log yet. Newest first.
export function mergeEvents(log, events) {
  const known = new Set(log.map((event) => event.id));
  const fresh = events.filter((event) => !known.has(event.id));
  if (fresh.length === 0) return log;
  return [...log, ...fresh].sort((a, b) => b.time - a.time).slice(0, MAX_EVENTS);
}
