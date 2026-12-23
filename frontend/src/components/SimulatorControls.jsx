import Icon from './Icon.jsx';

const ACTIONS = [
  ['slow', 'Slow it down', 'clock', 'Answers take over a second'],
  ['down', 'Take it down', 'cross', 'The server answers with error 503'],
  ['wrong', 'Return wrong data', 'warning', 'It answers, but the content is wrong'],
  ['fields', 'Change API fields', 'code', 'One field vanishes, one changes type'],
];

function Control({ id, label, icon, hint, className, ...button }) {
  return (
    <div className="control">
      <button type="button" className={`button ${className}`} aria-describedby={`${id}-hint`} {...button}>
        <Icon name={icon} /> {label}
      </button>
      <small id={`${id}-hint`} className="muted">{hint}</small>
    </div>
  );
}

// The buttons that break and repair the online store.
export default function SimulatorControls({ mode, secondsUntilRestore, onMode, onDeploy }) {
  const broken = mode !== 'normal';
  return (
    <section className="card" aria-labelledby="controls-title">
      <div className="row-between">
        <h2 id="controls-title">Break something</h2>
        <span className="muted">
          {broken ? `Recovers by itself in ${secondsUntilRestore ?? 0} s` : 'The store is running normally'}
        </span>
      </div>
      <div className="simulator-actions" role="group" aria-label="Control the online store">
        {ACTIONS.map(([value, label, icon, hint]) => (
          <Control
            key={value}
            id={value}
            label={label}
            icon={icon}
            hint={hint}
            className="button-danger"
            aria-pressed={mode === value}
            onClick={() => onMode(value)}
          />
        ))}
        <Control
          id="deploy"
          label="Mark a deploy"
          icon="flag"
          hint="Compares before and after"
          className="button-ghost"
          onClick={onDeploy}
        />
        <Control
          id="restore"
          label="Restore"
          icon="check"
          hint="Repairs the store now"
          className={broken ? '' : 'button-ghost'}
          onClick={() => onMode('normal')}
        />
      </div>
    </section>
  );
}
