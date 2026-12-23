import { useLocation } from 'react-router';

// Pages full of numbers get a quieter background, so the data stands out.
const DATA_PAGES = /^\/(dashboard|monitors|status)(\/|$)/;

// The grid and glow behind every page.
export default function Backdrop() {
  const { pathname } = useLocation();
  return (
    <div className={`backdrop ${DATA_PAGES.test(pathname) ? 'is-quiet' : ''}`} aria-hidden="true" />
  );
}
