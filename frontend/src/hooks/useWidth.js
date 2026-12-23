import { useEffect, useRef, useState } from 'react';

// The real pixel width of an element. Charts use it instead of scaling, so
// their text stays readable on phones.
export function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(700);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return [ref, width];
}
