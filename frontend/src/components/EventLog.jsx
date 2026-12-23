import { formatDateTime, formatTime } from '../utils/format.js';
import EmptyState from './EmptyState.jsx';

const DAY = 24 * 60 * 60 * 1000;
const showTime = (time) => (Date.now() - time > DAY ? formatDateTime(time) : formatTime(time));

// events: [{ id, time, kind, tone, text }], newest first
export default function EventLog({ events }) {
  if (events.length === 0) {
    return <EmptyState icon="pulse" title="Nothing has happened yet" text="Use a control and watch the events arrive." />;
  }
  return (
    <div className="event-log" role="log" aria-label="Event log" tabIndex="0">
      <ol className="timeline" reversed>
        {events.map((event) => (
          <li key={event.id} className={`is-${event.tone} ${event.kind === 'Alert' ? 'is-alert' : ''}`}>
            <p>{event.text}</p>
            <small className="muted">
              <span className="event-kind">{event.kind}</span> · {showTime(event.time)}
            </small>
          </li>
        ))}
      </ol>
    </div>
  );
}
