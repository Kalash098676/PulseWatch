import { Link } from 'react-router';

// Quick links to the sections of a long page. links: [[id, label]]
export default function SectionLinks({ links }) {
  return (
    <nav className="section-links" aria-label="On this page">
      {links.map(([id, label]) => (
        <Link key={id} to={`#${id}`} className="chip">{label}</Link>
      ))}
    </nav>
  );
}
