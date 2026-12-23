import { useId } from 'react';
import { useWidth } from '../hooks/useWidth.js';

const HEIGHT = 64;
const PADDING = 6;
const BASE_Y = HEIGHT - PADDING;

// Mini response time line on a monitor card. The numbers are written below it,
// so screen readers can skip the drawing.
export default function Sparkline({ checks }) {
  const [box, width] = useWidth();
  const gradient = useId();
  const hasLine = checks.length >= 2;

  const max = Math.max(...checks.map((check) => check.ms ?? 0), 1);
  const points = checks.map((check, index) => ({
    x: PADDING + (index / Math.max(checks.length - 1, 1)) * (width - 2 * PADDING),
    y: BASE_Y - ((check.ms ?? 0) / max) * (BASE_Y - PADDING),
    bad: check.bad,
  }));
  const line = points.map(({ x, y }) => `${x},${y}`).join(' ');

  return (
    <div className="sparkline" ref={box}>
      {!hasLine && <p className="sparkline-empty muted">The graph appears after two checks.</p>}
      {hasLine && (
        <>
          <svg width={width} height={HEIGHT} aria-hidden="true">
            <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--chart-line)" stopOpacity="0.35" />
              <stop offset="1" stopColor="var(--chart-line)" stopOpacity="0" />
            </linearGradient>
            <polygon
              points={`${points[0].x},${BASE_Y} ${line} ${points.at(-1).x},${BASE_Y}`}
              fill={`url(#${gradient})`}
            />
            <polyline points={line} />
            {points.filter((point) => point.bad).map(({ x, y }) => (
              <circle key={x} cx={x} cy={y} r="3.5" />
            ))}
          </svg>
          <small className="muted">
            Response time, last {checks.length} checks
            {points.some((point) => point.bad) && (
              <> · <span className="sparkline-key" aria-hidden="true">●</span> failed or unusual</>
            )}
          </small>
        </>
      )}
    </div>
  );
}
