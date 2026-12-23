import Icon from './Icon.jsx';

// Says what is missing and, as children, what to do about it.
export default function EmptyState({ icon, title, text, children }) {
  return (
    <div className="empty">
      <span className="empty-icon"><Icon name={icon} /></span>
      <strong className="empty-title">{title}</strong>
      <p className="muted">{text}</p>
      {children}
    </div>
  );
}
