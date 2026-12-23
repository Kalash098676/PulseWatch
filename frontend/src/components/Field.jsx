// A label, an input (or the control passed as children) and a note below it.
export default function Field({ id, label, hint, error, children, ...inputProps }) {
  const note = error || hint;
  const shared = {
    id,
    name: id,
    'aria-invalid': Boolean(error),
    'aria-describedby': note ? `${id}-note` : undefined,
    ...inputProps,
  };

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children ? <select {...shared}>{children}</select> : <input {...shared} />}
      {note && (
        <small id={`${id}-note`} className={error ? 'field-error' : 'muted'}>
          {note}
        </small>
      )}
    </div>
  );
}
