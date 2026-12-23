// Small line icons, drawn by hand on a 20 x 20 grid. They are decoration: the
// text next to them always says the same thing.
const PATHS = {
  grid: 'M3 3h6v6H3zM11 3h6v6h-6zM3 11h6v6H3zM11 11h6v6h-6z',
  check: 'M4 10.5l4 4 8-9',
  warning: 'M10 3l8 14H2zM10 8.5v3.5M10 14.4v.2',
  cross: 'M5 5l10 10M15 5L5 15',
  pause: 'M7 4v12M13 4v12',
  tool: 'M16.5 6a4 4 0 0 1-5.3 4.9L6 16.5A1.7 1.7 0 0 1 3.5 14l5.6-5.2A4 4 0 0 1 14 3.5l-2.2 2.2 2.5 2.5z',
  clock: 'M10 3a7 7 0 1 0 0 14a7 7 0 1 0 0-14M10 6v4l3 2',
  bell: 'M5 14V9a5 5 0 0 1 10 0v5l1.5 1.5h-13zM8.5 17.5h3',
  code: 'M7 5l-5 5 5 5M13 5l5 5-5 5',
  flag: 'M5 17.5V3h10l-2.5 3.5L15 10H5',
  pulse: 'M2 11h4l2-6 4 11 2-5h4',
};

export default function Icon({ name }) {
  return (
    <svg className="icon" viewBox="0 0 20 20" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
