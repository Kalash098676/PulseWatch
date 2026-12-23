// Title, one short sentence, and the main actions (as children) on the right.
// `status` is an optional status pill next to the title.
export default function PageHeader({ title, description, status, children }) {
  return (
    <header className="page-header">
      <div className="min-zero">
        <div className="page-title">
          <h1>{title}</h1>
          {status}
        </div>
        <p className="muted">{description}</p>
      </div>
      {children && <div className="button-row">{children}</div>}
    </header>
  );
}
