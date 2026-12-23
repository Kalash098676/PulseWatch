import { useState } from 'react';
import { formatPercent } from '../utils/format.js';

function level(uptime) {
  if (uptime == null) return 'none';
  if (uptime >= 99.5) return 'good';
  return uptime >= 95 ? 'fair' : 'poor';
}

const LEGEND = [
  ['good', '99.5% or more'],
  ['fair', '95% or more'],
  ['poor', 'Below 95%'],
  ['none', 'No data'],
];

// The server groups the checks by UTC day, so the date must stay in UTC.
function describe({ date, uptime }) {
  const day = new Date(date).toLocaleDateString([], { month: 'short', day: 'numeric', timeZone: 'UTC' });
  return `${day}: ${uptime == null ? 'no data' : `${formatPercent(uptime)} uptime`}`;
}

// One bar per day. Worse days are also shorter, not only another colour.
// Point at a bar, or use the arrow keys, to read its day.
export default function UptimeBars({ name, days }) {
  const [selected, setSelected] = useState(null);
  const problemDays = days.filter(({ uptime }) => uptime != null && uptime < 99.5).length;

  function selectAt(event) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(((event.clientX - left) / width) * days.length);
    setSelected(Math.min(Math.max(index, 0), days.length - 1));
  }

  function selectWithKeys(event) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setSelected((now) => Math.min(Math.max((now ?? days.length) + step, 0), days.length - 1));
  }

  return (
    <div>
      <div
        className="uptime-bars"
        role="img"
        aria-label={`Daily uptime of ${name}, last ${days.length} days: ${problemDays} below 99.5%. Use the left and right arrow keys to read each day.`}
        tabIndex="0"
        onPointerDown={selectAt}
        onPointerMove={selectAt}
        onPointerLeave={() => setSelected(null)}
        onKeyDown={selectWithKeys}
        onBlur={() => setSelected(null)}
      >
        {days.map(({ date, uptime }, index) => (
          <span
            key={date}
            className={`uptime-bar uptime-${level(uptime)} ${index === selected ? 'is-selected' : ''}`}
          />
        ))}
      </div>
      <div className="uptime-axis muted">
        <span>{days.length - 1} days ago</span>
        <strong role="status">{selected != null && describe(days[selected])}</strong>
        <span>Today</span>
      </div>
    </div>
  );
}

export function UptimeLegend() {
  return (
    <ul className="uptime-legend muted" aria-label="Meaning of the bars">
      {LEGEND.map(([name, text]) => (
        <li key={name}><span className={`uptime-key uptime-${name}`} /> {text}</li>
      ))}
    </ul>
  );
}
