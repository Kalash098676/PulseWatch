import { Link, useParams } from 'react-router';
import EmptyState from '../components/EmptyState.jsx';
import IncidentList from '../components/IncidentList.jsx';
import MaintenanceList from '../components/MaintenanceList.jsx';
import ReportProblem from '../components/ReportProblem.jsx';
import Reveal from '../components/Reveal.jsx';
import Section from '../components/Section.jsx';
import ServiceCard from '../components/ServiceCard.jsx';
import { SkeletonCards } from '../components/Skeleton.jsx';
import StatusBanner from '../components/StatusBanner.jsx';
import { UptimeLegend } from '../components/UptimeBars.jsx';
import { usePolling } from '../hooks/usePolling.js';

// Shown until the page is loaded, or when it does not exist.
function Unavailable({ error }) {
  return (
    <div className="container container-narrow stack">
      {error ? (
        <div className="card">
          <EmptyState icon="warning" title="This status page cannot be shown" text={error.message}>
            <Link to="/" className="button">Go to PulseWatch</Link>
          </EmptyState>
        </div>
      ) : (
        <>
          <SkeletonCards count={1} height={180} label="Loading status" />
          <SkeletonCards count={2} height={170} className="stack" label="Loading services" />
        </>
      )}
    </div>
  );
}

export default function PublicStatus() {
  const { slug } = useParams();
  const { data: page, error, updatedAt } = usePolling(`/status/${encodeURIComponent(slug)}`, 15_000);
  if (!page) return <Unavailable error={error} />;

  return (
    <div className="container container-narrow stack">
      <StatusBanner
        owner={page.owner}
        overall={page.overall}
        services={page.services}
        updatedAt={updatedAt}
      />
      {error && (
        <p className="form-error" role="alert">
          The status could not be refreshed, so it may be out of date.
        </p>
      )}

      {page.maintenance.length > 0 && (
        <Section title="Maintenance">
          <MaintenanceList windows={page.maintenance} />
        </Section>
      )}

      {page.services.length > 0 && (
        <section className="services" aria-labelledby="services-title">
          <div className="row-between">
            <h2 id="services-title">Services</h2>
            <UptimeLegend />
          </div>
          {page.services.map((service) => (
            <Reveal key={service.id}><ServiceCard service={service} /></Reveal>
          ))}
        </section>
      )}

      <Section title="Recent incidents">
        {page.incidents.length > 0 ? (
          <IncidentList incidents={page.incidents} />
        ) : (
          <EmptyState icon="check" title="No incidents recorded" text="Problems and their updates will appear here." />
        )}
      </Section>

      <section id="report" aria-label="Report a problem">
        <ReportProblem slug={slug} services={page.services} />
      </section>
    </div>
  );
}
