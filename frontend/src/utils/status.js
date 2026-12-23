// What to show for a monitor: being paused or in maintenance is more useful to
// know than the result of the last check.
export function shownStatus(monitor) {
  if (monitor.paused) return 'paused';
  return monitor.maintenance ? 'maintenance' : monitor.status;
}
