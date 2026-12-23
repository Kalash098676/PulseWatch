import { Link } from 'react-router';
import Heartbeat from '../components/Heartbeat.jsx';
import HeroScene from '../components/HeroScene.jsx';
import InstantCheck from '../components/InstantCheck.jsx';
import Reveal from '../components/Reveal.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { usePolling } from '../hooks/usePolling.js';

const FEATURES = [
  ['Checks that look deeper', 'Status code, speed, page size and the text that must be there. A page that loads but shows the wrong thing still counts as broken.'],
  ['Learns what normal means', 'An Isolation Forest studies each site and points out odd behaviour, even while the site still answers.'],
  ['Fewer false alarms', 'An incident opens after three failed checks in a row and closes after two good ones. Mark an alert as false and the model learns from it.'],
  ['A page for your users', 'Every account gets a public status page with uptime history, incident updates and a way to report a problem.'],
];

export default function Home() {
  const { user } = useAuth();
  const { data: simulation } = usePolling('/demo', 4000);
  const alarm = Boolean(simulation && simulation.status !== 'operational');

  return (
    <>
      <section className="hero">
        <HeroScene alarm={alarm} />
        <h1>Know it's <span className="glow-text">breaking</span> before your users do.</h1>
        <p className="hero-text">
          PulseWatch checks your websites around the clock, spots unusual behaviour
          and keeps your users informed.
        </p>
        <div className="hero-actions">
          <Link to={user ? '/dashboard' : '/signup'} className="button button-large">
            {user ? 'Open dashboard' : 'Start monitoring'}
          </Link>
          <Link to="/simulator" className="button button-ghost button-large">Try the live simulator</Link>
        </div>
        <Heartbeat alarm={alarm} />
        {simulation && (
          <p className="hero-live">
            <span className="muted">Live simulator</span> <StatusBadge status={simulation.status} />
          </p>
        )}
        <Link to="#features" className="scroll-link">See what it does <span aria-hidden="true">↓</span></Link>
      </section>

      <section className="container container-narrow"><Reveal><InstantCheck /></Reveal></section>

      <section className="container" id="features">
        <Reveal><h2 className="section-title">What it does</h2></Reveal>
        <div className="grid grid-two">
          {FEATURES.map(([title, text], index) => (
            <Reveal key={title} delay={(index % 2) * 100}>
              <article className="card card-hover">
                <h3>{title}</h3>
                <p className="muted">{text}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
}
