import { useState } from 'react';

// Shared form behaviour: runs `action`, remembers its error, and reports when
// it is busy so that buttons can be disabled.
export function useSubmit(action) {
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event?.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await action();
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  }

  return { submit, submitting, error };
}
