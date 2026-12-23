import { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router';

// A new key makes React build the page again, which restarts the CSS entrance
// animation on every navigation.
export default function PageTransition({ children }) {
  const { pathname, hash, key } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    // Back and forward (POP) keep the scroll position chosen by the browser.
    else if (navigationType !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' });
    // `key` is new on every click, so the same link works a second time.
  }, [pathname, hash, key, navigationType]);

  return <main key={pathname} className="page">{children}</main>;
}
