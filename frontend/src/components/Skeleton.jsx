// Grey shapes in place of content that is still loading. `label` is read out by
// screen readers, for which the shapes themselves mean nothing.
export function SkeletonCards({ count, className = 'grid', height, label }) {
  return (
    <div className={className} role="status" aria-label={label}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="card skeleton-card" style={{ minHeight: height }}>
          <span className="skeleton" style={{ width: '45%' }} />
          <span className="skeleton skeleton-big" style={{ width: '70%' }} />
          <span className="skeleton" style={{ width: '60%' }} />
        </div>
      ))}
    </div>
  );
}
