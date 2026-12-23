import { useState } from 'react';
import { useSubmit } from '../hooks/useSubmit.js';
import AuthAside from './AuthAside.jsx';
import Field from './Field.jsx';

// Shared by the Login and Signup pages. `fields` describes the inputs, and
// `onSubmit` receives the typed values, for example { email, password }.
export default function AuthForm({
  title, subtitle, asideTitle, fields, submitLabel, onSubmit, footer,
}) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(fields.map((field) => [field.name, ''])),
  );
  const { submit, submitting, error } = useSubmit(() => onSubmit(values));

  return (
    <section className="container auth-page">
      <form className="card auth-card" onSubmit={submit} noValidate>
        <div>
          <h1>{title}</h1>
          <p className="muted">{subtitle}</p>
        </div>
        {error && <p className="form-error" role="alert">{error.message}</p>}

        {fields.map(({ name, ...field }) => (
          <Field
            key={name}
            id={name}
            {...field}
            error={error?.fields[name]}
            value={values[name]}
            onChange={(event) => setValues({ ...values, [name]: event.target.value })}
          />
        ))}

        <button type="submit" className="button button-block" disabled={submitting}>
          {submitting ? 'Please wait…' : submitLabel}
        </button>
        <p className="auth-footer muted">{footer}</p>
      </form>
      <AuthAside title={asideTitle} />
    </section>
  );
}
