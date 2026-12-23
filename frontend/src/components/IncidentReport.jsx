import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { copyFrom } from '../utils/copy.js';

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

function ReportDialog({ incidentId, onClose }) {
  const dialog = useRef(null);
  const textarea = useRef(null);
  const [report, setReport] = useState(null); // { text, fileName }
  const [message, setMessage] = useState('');

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    api(`/incidents/${incidentId}/report?timeZone=${encodeURIComponent(timeZone)}`)
      .then(setReport)
      .catch((err) => setMessage(err.message));
    return () => element.close();
  }, [incidentId]);

  async function copy() {
    setMessage(await copyFrom(textarea.current));
  }

  function download() {
    const url = URL.createObjectURL(new Blob([report.text], { type: 'text/markdown' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = report.fileName;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <dialog
      ref={dialog}
      className="card dialog dialog-wide"
      aria-labelledby="report-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <h2 id="report-title">Incident report</h2>
      {report && (
        <>
          <p className="muted" id="report-note">
            You can edit the text before you share it. Your edits are not saved here.
          </p>
          <textarea
            ref={textarea}
            className="report-text"
            aria-labelledby="report-title"
            aria-describedby="report-note"
            value={report.text}
            onChange={(event) => setReport({ ...report, text: event.target.value })}
          />
        </>
      )}
      <p className="muted" role="status">{message || (report ? '' : 'Loading…')}</p>
      <div className="dialog-actions">
        <button type="button" className="button button-ghost" onClick={onClose}>Close</button>
        <button type="button" className="button button-ghost" disabled={!report} onClick={download}>
          Download
        </button>
        <button type="button" className="button" disabled={!report} onClick={copy}>Copy text</button>
      </div>
    </dialog>
  );
}

// The button on an incident, together with the window it opens.
export default function IncidentReport({ incidentId }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="chip" onClick={() => setOpen(true)}>Create report</button>
      {open && <ReportDialog incidentId={incidentId} onClose={() => setOpen(false)} />}
    </>
  );
}
