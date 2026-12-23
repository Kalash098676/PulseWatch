import Reveal from './Reveal.jsx';

// One titled card on a page. Shows grey lines until `loading` is false.
// `id` makes it a target for links such as "#incidents".
export default function Section({ id, title, action, loading = false, children }) {
  return (
    <Reveal>
      <section className="card section" id={id}>
        <div className="row-between">
          <h2>{title}</h2>
          {action}
        </div>
        {loading ? (
          <div className="skeleton-lines" role="status" aria-label={`Loading: ${title}`}>
            <span className="skeleton" />
            <span className="skeleton" />
            <span className="skeleton" />
          </div>
        ) : children}
      </section>
    </Reveal>
  );
}
