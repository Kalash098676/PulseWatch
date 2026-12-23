// A likely cause with advice. `matching` and `of` say how many failed checks
// point to it, and are only known for incidents.
export default function CauseHint({ hint }) {
  return (
    <div className="cause-hint">
      <p><strong>Likely cause: {hint.label}</strong></p>
      <p>{hint.meaning} <span className="muted">{hint.advice}</span></p>
      <small className="muted">
        {hint.of > 0 && `Based on ${hint.matching} of ${hint.of} failed checks. `}
        This is a hint from the outside, not a certain diagnosis.
      </small>
    </div>
  );
}
