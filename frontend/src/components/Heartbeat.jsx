const BEAT =
  'M0 60h180l14-22 16 22h50l12 14 20-66 24 100 16-48h110l14-22 16 22h50l12 14 20-66 24 100 16-48h206';

// Two copies of one line: a faint one that is always there, and a bright pulse
// that travels along it. CSS turns both red and faster when `alarm` is true.
export default function Heartbeat({ alarm = false }) {
  return (
    <svg className={`heartbeat ${alarm ? 'is-alarm' : ''}`} viewBox="0 0 800 120" aria-hidden="true">
      <path className="heartbeat-track" d={BEAT} />
      <path className="heartbeat-pulse" d={BEAT} pathLength="100" />
    </svg>
  );
}
