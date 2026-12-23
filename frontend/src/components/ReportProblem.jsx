import { useState } from 'react';
import Icon from './Icon.jsx';
import ReportForm from './ReportForm.jsx';

// An invitation, then the form, then a thank-you.
export default function ReportProblem({ slug, services }) {
  const [open, setOpen] = useState(false);
  const [thanks, setThanks] = useState('');

  if (open && !thanks) return <ReportForm slug={slug} services={services} onSent={setThanks} />;
  return (
    <div className="card report-invite">
      {thanks ? (
        <p role="status"><Icon name="check" /> {thanks}</p>
      ) : (
        <>
          <div>
            <h2>Something not working?</h2>
            <p className="muted">Tell the owner of this page what you see.</p>
          </div>
          <button type="button" className="button" onClick={() => setOpen(true)}>Report a problem</button>
        </>
      )}
    </div>
  );
}
