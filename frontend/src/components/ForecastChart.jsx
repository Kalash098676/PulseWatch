import { useWidth } from '../hooks/useWidth.js';
import { niceMax } from '../utils/chart.js';
import { formatDateTime } from '../utils/format.js';

const HEIGHT = 220;
const MARGIN = { top: 20, right: 16, bottom: 28, left: 56 };
const BASE_Y = HEIGHT - MARGIN.bottom;

// Hourly averages, the regression line and the limit. The exact numbers are in
// the text above the chart, so this is a picture for screen readers.
export default function ForecastChart({ history, line, limitMs }) {
  const [box, width] = useWidth();
  const first = history[0].time;
  const end = Math.max(history.at(-1).time, line?.[1].time ?? 0);
  // A far-away limit would flatten the line, so it is only drawn when near.
  const highest = Math.max(...history.map(({ ms }) => ms), line?.[1].ms ?? 0);
  const showLimit = limitMs <= highest * 4;
  const max = niceMax((showLimit ? Math.max(highest, limitMs) : highest) * 1.05);

  const x = (time) =>
    MARGIN.left + ((time - first) / Math.max(end - first, 1)) * (width - MARGIN.left - MARGIN.right);
  const y = (ms) => BASE_Y - (ms / max) * (BASE_Y - MARGIN.top);

  return (
    <div className="chart">
      <ul className="chart-legend" aria-label="Legend">
        <li><span className="key key-line" />Hourly average</li>
        {line && <li><span className="key key-trend" />Trend</li>}
        {showLimit && <li><span className="key key-limit" />Limit</li>}
      </ul>
      <div className="chart-plot forecast-plot" ref={box}>
        <svg width={width} height={HEIGHT} role="img" aria-label="Hourly response times with trend and limit">
          {[0, 0.5, 1].map((part) => (
            <g key={part}>
              <line className="chart-grid" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(max * part)} y2={y(max * part)} />
              <text className="chart-label" x={MARGIN.left - 8} y={y(max * part) + 4} textAnchor="end">
                {Math.round(max * part)} ms
              </text>
            </g>
          ))}
          {showLimit && (
            <line className="chart-limit" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(limitMs)} y2={y(limitMs)} />
          )}
          <polyline className="chart-line" points={history.map(({ time, ms }) => `${x(time)},${y(ms)}`).join(' ')} />
          {line && (
            <line className="chart-trend" x1={x(line[0].time)} y1={y(line[0].ms)} x2={x(line[1].time)} y2={y(line[1].ms)} />
          )}
          <text className="chart-label" x={MARGIN.left} y={HEIGHT - 8}>{formatDateTime(first)}</text>
          <text className="chart-label" x={width - MARGIN.right} y={HEIGHT - 8} textAnchor="end">
            {formatDateTime(end)}
          </text>
        </svg>
      </div>
    </div>
  );
}
