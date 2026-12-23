import { Link, NavLink } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, loading, logout } = useAuth();

  return (
    <header className="navbar">
      <nav className="navbar-inner" aria-label="Main">
        <Link to="/" className="brand" aria-label="PulseWatch home">
          <svg viewBox="0 0 32 20" aria-hidden="true">
            <path d="M1 11h8l3-8 5 15 3-7h11" />
          </svg>
          <span className="brand-name">PulseWatch</span>
        </Link>

        {!loading && (
          <div className="navbar-links">
            <NavLink to="/simulator" className="nav-link">Simulator</NavLink>
            {user ? (
              <>
                <NavLink to="/dashboard" className="nav-link">Dashboard</NavLink>
                <button type="button" className="button button-ghost" onClick={logout}>
                  Log out
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className="nav-link">Log in</NavLink>
                <Link to="/signup" className="button">Sign up</Link>
              </>
            )}
          </div>
        )}
      </nav>
    </header>
  );
}
