import { useRef, useState } from 'react';
import { API_URL } from '../api/client.js';
import { copyFrom } from '../utils/copy.js';

function CopyField({ id, label, value }) {
  const input = useRef(null);
  const [message, setMessage] = useState('');

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="copy-field">
        <input
          ref={input}
          id={id}
          value={value}
          readOnly
          onFocus={(event) => event.target.select()}
        />
        <button
          type="button"
          className="button button-ghost"
          aria-label={`Copy ${label}`}
          onClick={async () => setMessage(await copyFrom(input.current))}
        >
          Copy
        </button>
      </div>
      <small className="muted" role="status">{message}</small>
    </div>
  );
}

export default function BadgePanel({ slug, monitor }) {
  const [scope, setScope] = useState('service');

  const image = `${API_URL}/badge/${slug}${scope === 'service' ? `/${monitor.id}` : ''}.svg`;
  const page = `${window.location.origin}/status/${slug}`;

  return (
    <div className="stack">
      <p className="muted">
        A small live image for your website or README. It shows the same status as your public
        status page.
      </p>
      <div className="row-between">
        {/* The extra value makes the browser load a fresh preview after each check. */}
        <img
          className="badge-preview"
          src={`${image}?v=${encodeURIComponent(monitor.lastCheckedAt ?? '')}`}
          alt="Preview of the status badge"
        />
        <div className="button-row" role="group" aria-label="What the badge shows">
          {[['service', 'This service'], ['all', 'All services']].map(([value, label]) => (
            <button
              key={value}
              type="button"
              className="chip"
              aria-pressed={scope === value}
              onClick={() => setScope(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {/* `key` clears the "Copied." message when the text changes. */}
      <CopyField
        key={`markdown-${scope}`}
        id="badge-markdown"
        label="Markdown"
        value={`[![Service status](${image})](${page})`}
      />
      <CopyField
        key={`html-${scope}`}
        id="badge-html"
        label="HTML"
        value={`<a href="${page}"><img src="${image}" alt="Service status"></a>`}
      />
      {API_URL.includes('localhost') && (
        <small className="muted">
          These addresses work on this computer only. Other people can see the badge once
          PulseWatch is online.
        </small>
      )}
    </div>
  );
}
