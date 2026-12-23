import { Link } from 'react-router';

export default function NotFound() {
  return (
    <section className="page-message">
      <h1>Page not found</h1>
      <p><Link to="/">Go back home</Link></p>
    </section>
  );
}
