import { formatMs } from '../utils/format.js';

const LABELS = { healthy: 'Healthy', fair: 'Fair', poor: 'Poor' };
const RADIUS = 52;

// What each part measures and how its points are given.
const PARTS = {
  uptime: {
    title: 'Uptime',
    describe: ({ value }) => `${value}% of checks succeeded`,
    rule: () => 'Full points at 100%. Every 1% of failed checks costs 10 points.',
  },
  speed: {
    title: 'Speed',
    describe: ({ value }) => (value == null ? 'No successful checks' : `${formatMs(value)} on average`),
    rule: (limitMs) =>
      `Full points up to ${formatMs(limitMs / 2)}, none from ${formatMs(limitMs)}, which is your response time limit.`,
  },
  stability: {
    title: 'Stability',
    describe: ({ value }) => (value == null ? 'No successful checks' : `${value}% of checks were unusual`),
    rule: () => 'Up to 5% is normal and costs nothing. No points from 25%.',
  },
};

export default function HealthScore({ health }) {
  if (health.score == null) {
    return (
      <p className="muted">
        The score appears after {health.neededChecks} checks ({health.checks} so far).
      </p>
    );
  }

  return (
    <div className={`health health-${health.label}`}>
      <div className="health-ring">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r={RADIUS} />
          {health.score > 0 && (
            <circle
              className="health-value"
              cx="60"
              cy="60"
              r={RADIUS}
              pathLength="100"
              strokeDasharray={`${health.score} 100`}
            />
          )}
        </svg>
        <p>
          <strong>{health.score}</strong>
          <span>{LABELS[health.label]}</span>
        </p>
      </div>

      <div className="health-parts">
        {health.parts.map((part) => (
          <div key={part.name}>
            <div className="row-between">
              <strong>{PARTS[part.name].title}</strong>
              <span>{part.points} of {part.max} points</span>
            </div>
            <div className="health-bar" aria-hidden="true">
              <span style={{ width: `${(part.points / part.max) * 100}%` }} />
            </div>
            <small className="muted">
              {PARTS[part.name].describe(part)}. {PARTS[part.name].rule(health.limitMs)}
            </small>
          </div>
        ))}
        <p className="health-sum">
          {health.parts.map((part) => part.points).join(' + ')} = <strong>{health.score}</strong>
          <small className="muted"> out of 100, from the last 24 hours</small>
        </p>
      </div>
    </div>
  );
}
