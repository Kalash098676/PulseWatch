// Pulses for a live status. It always stands next to a label with the same
// meaning, so it is hidden from screen readers.
export default function PulseDot({ status }) {
  return <span className={`pulse-dot status-${status}`} aria-hidden="true" />;
}
