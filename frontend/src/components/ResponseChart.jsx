import { useId, useState } from 'react';
import { useWidth } from '../hooks/useWidth.js';
import { areaPath, formatAxisTime, linePath, niceMax, niceTicks, splitRuns } from '../utils/chart.js';
import { formatDateTime, formatMs, formatTime } from '../utils/format.js';

const MARGIN = { top: 16, right: 16, bottom: 28, left: 64 };
const DAY = 24 * 60 * 60 * 1000;

function headline(point) {
  if (point.maintenance) return 'Maintenance';
  return point.failed ? 'Failed' : formatMs(point.ms);
}

function describe(point) {
  if (point.maintenance) return 'Not counted';
  if (point.failed) return '✕ Failed check';
  return point.anomaly ? '◆ Unusual' : '✓ Normal';
}

// Response time graph drawn by hand in SVG.
// points: [{ time, ms, failed, anomaly, maintenance }], alarm: draw the line in red
// deployments: [{ id, label, deployedAt }], drawn as vertical lines
export default function ResponseChart({ points, alarm = false, deployments = [], height = 260 }) {
  const [box, width] = useWidth();
  const [selected, setSelected] = useState(null);
  const gradient = useId();

  const baseY = height - MARGIN.bottom;
  const hasData = points.length > 0;
  const first = points[0]?.time;
  const span = Math.max(points.at(-1)?.time - first, 1);
  const max = niceMax(Math.max(0, ...points.filter((p) => !p.failed).map((p) => p.ms)));
  const innerWidth = Math.max(width - MARGIN.left - MARGIN.right, 1);
  const right = MARGIN.left + innerWidth;
  const toY = (ms) => baseY - (ms / max) * (baseY - MARGIN.top);

  const placed = points.map((point) => ({
    ...point,
    x: MARGIN.left + ((point.time - first) / span) * innerWidth,
    y: toY(point.ms),
  }));
  const runs = splitRuns(placed);

  // Fewer time labels on small screens, so that they never overlap.
  const columns = points.length > 1 ? Math.max(Math.min(Math.floor(innerWidth / 170), 5), 1) : 0;
  const times = Array.from({ length: columns + 1 }, (_, index) => ({
    x: MARGIN.left + (index / Math.max(columns, 1)) * innerWidth,
    text: hasData && formatAxisTime(first + (index / Math.max(columns, 1)) * span, span),
    anchor: index === 0 ? 'start' : index === columns ? 'end' : 'middle',
  }));

  // Points are grouped in time, so the newest mark can be later than the last one.
  const marks = deployments
    .map(({ id, label, deployedAt }) => ({ id, label, time: new Date(deployedAt).getTime() }))
    .filter(({ time }) => hasData && time >= first)
    .map((mark) => ({
      ...mark,
      x: MARGIN.left + Math.min((mark.time - first) / span, 1) * innerWidth,
    }));
  const active = selected == null ? null : placed[Math.min(selected, placed.length - 1)];
  const timeLabel = span > DAY ? formatDateTime : formatTime;

  function selectNearest(event) {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
    let nearest = 0;
    placed.forEach((point, index) => {
      if (Math.abs(point.x - x) < Math.abs(placed[nearest].x - x)) nearest = index;
    });
    setSelected(nearest);
  }

  function selectWithKeys(event) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setSelected((now) => Math.min(Math.max((now ?? points.length) + step, 0), points.length - 1));
  }

  return (
    <div className={`chart ${alarm ? 'is-alarm' : ''}`}>
      <ul className="chart-legend" aria-label="Legend">
        <li><span className="key key-line" />Response time</li>
        <li><span className="key key-anomaly" />Unusual</li>
        <li><span className="key key-failed">✕</span>Failed</li>
        {points.some((point) => point.maintenance) && (
          <li><span className="key key-maintenance" />Maintenance</li>
        )}
        {marks.length > 0 && <li><span className="key key-deploy" />Deployment</li>}
      </ul>

      <div className="chart-plot" ref={box} style={{ minHeight: height }}>
        {!hasData && <p className="chart-empty muted">No checks in this period yet.</p>}
        {hasData && (
          <svg
            width={width}
            height={height}
            role="img"
            aria-label="Response time over time. Use the left and right arrow keys to read values."
            tabIndex="0"
            onPointerMove={selectNearest}
            onPointerLeave={() => setSelected(null)}
            onKeyDown={selectWithKeys}
            onBlur={() => setSelected(null)}
          >
            <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
              <stop className="chart-area-top" offset="0" />
              <stop className="chart-area-bottom" offset="1" />
            </linearGradient>

            {niceTicks(max).map((ms) => (
              <g key={ms}>
                <line className="chart-grid" x1={MARGIN.left} x2={right} y1={toY(ms)} y2={toY(ms)} />
                <text className="chart-label" x={MARGIN.left - 8} y={toY(ms) + 4} textAnchor="end">
                  {ms.toLocaleString()} ms
                </text>
              </g>
            ))}
            {times.map(({ x, text, anchor }) => (
              <g key={x}>
                <line className="chart-grid" x1={x} x2={x} y1={MARGIN.top} y2={baseY} />
                <text className="chart-label" x={x} y={height - 8} textAnchor={anchor}>{text}</text>
              </g>
            ))}

            {marks.map((mark) => (
              <line key={mark.id} className="chart-deploy" x1={mark.x} x2={mark.x} y1={MARGIN.top} y2={baseY}>
                <title>{`${mark.label}, ${formatDateTime(mark.time)}`}</title>
              </line>
            ))}
            {active && (
              <line className="chart-cursor" x1={active.x} x2={active.x} y1={MARGIN.top} y2={baseY} />
            )}
            <path d={areaPath(runs, baseY)} fill={`url(#${gradient})`} />
            <path className="chart-line" d={linePath(runs)} />
            {/* A single good check between two failures is too short for a line. */}
            {runs.filter((run) => run.length === 1).map(([point]) => (
              <circle key={point.time} className="chart-single" cx={point.x} cy={point.y} r="3" />
            ))}

            {placed.map((point) => {
              const band = { x1: point.x, x2: point.x, y1: MARGIN.top, y2: baseY };
              if (point.maintenance) return <line key={point.time} className="chart-maintenance" {...band} />;
              if (point.failed) {
                return (
                  <g key={point.time} className="chart-failed">
                    <line {...band} />
                    <path d={`M${point.x - 4} ${baseY - 12}l8 8m0 -8l-8 8`} />
                  </g>
                );
              }
              if (point.anomaly) {
                return (
                  <g key={point.time} className="chart-unusual">
                    <line {...band} />
                    <circle cx={point.x} cy={point.y} r="13" />
                    <path className="chart-anomaly" d={`M${point.x} ${point.y - 7}l7 7l-7 7l-7 -7z`} />
                  </g>
                );
              }
              return null;
            })}
            {active && !active.failed && !active.maintenance && (
              <circle className="chart-dot" cx={active.x} cy={active.y} r="5" />
            )}
          </svg>
        )}
        {active && (
          <div
            className="chart-tooltip"
            role="status"
            style={{ left: Math.min(Math.max(active.x, 80), Math.max(width - 80, 80)) }}
          >
            <strong>{headline(active)}</strong>
            <span>{describe(active)}</span>
            <span>{timeLabel(active.time)}</span>
          </div>
        )}
      </div>

      {hasData && (
        <details className="chart-table">
          <summary>View as table</summary>
          <div className="table-scroll table-tall" tabIndex="0" role="region" aria-label="Graph values">
            <table>
              <thead><tr><th>Time</th><th>Response time</th><th>Result</th></tr></thead>
              <tbody>
                {points.toReversed().map((point) => (
                  <tr key={point.time}>
                    <td>{timeLabel(point.time)}</td>
                    <td>{formatMs(point.ms)}</td>
                    <td>{describe(point)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}
