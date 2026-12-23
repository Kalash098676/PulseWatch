// Points around the headline, each joined to the middle by a curved line.
// [x, y, curve] on a 1200 x 720 grid. The middle stays free for the text.
const POINTS = [
  [70, 120, -60], [190, 300, 40], [60, 470, 70], [250, 600, 50], [300, 90, -40],
  [1130, 110, -60], [1010, 290, 40], [1145, 460, 70], [950, 610, 50], [890, 80, -40],
];
const CENTRE = { x: 600, y: 330 };
const RINGS = [0, 1, 2];

const curveTo = (x, y, bend) =>
  `M${x} ${y}Q${(x + CENTRE.x) / 2} ${(y + CENTRE.y) / 2 + bend} ${CENTRE.x} ${CENTRE.y}`;

// The moving picture behind the headline: websites sending their signals to
// PulseWatch. Decoration only. CSS moves it, and `alarm` turns it red.
export default function HeroScene({ alarm = false }) {
  return (
    <div className={`hero-scene ${alarm ? 'is-alarm' : ''}`} aria-hidden="true">
      <span className="hero-light hero-light-left" />
      <span className="hero-light hero-light-right" />
      <svg viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid slice">
        <radialGradient id="hero-glow">
          <stop className="hero-glow-inner" offset="0" />
          <stop className="hero-glow-outer" offset="1" />
        </radialGradient>
        {RINGS.map((index) => (
          <circle
            key={index}
            className="hero-ring"
            cx={CENTRE.x}
            cy={CENTRE.y}
            r="560"
            style={{ animationDelay: `${index * -3}s` }}
          />
        ))}
        {POINTS.map(([x, y, bend], index) => {
          const path = curveTo(x, y, bend);
          // Different starts and speeds, so the signals never move in step.
          const timing = { animationDelay: `${index * -1.7}s`, animationDuration: `${5 + (index % 4)}s` };
          return (
            <g key={path}>
              <path className="hero-link" d={path} />
              <path className="hero-signal" d={path} pathLength="100" style={timing} />
              <circle className="hero-halo" cx={x} cy={y} r="24" style={timing} />
              <circle className="hero-point" cx={x} cy={y} r="4.5" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
