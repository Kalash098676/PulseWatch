import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../utils/motion.js';

const DURATION_MS = 800;

// A number that runs from its previous value to the new one.
export default function CountUp({ value, decimals = 0, suffix = '' }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    if (value == null) return undefined;
    const start = performance.now();
    const origin = from.current;
    let frame;

    function step(now) {
      const progress = prefersReducedMotion() ? 1 : Math.min((now - start) / DURATION_MS, 1);
      const eased = 1 - (1 - progress) ** 3;
      from.current = origin + (value - origin) * eased;
      setShown(from.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  if (value == null) return '–';
  // Whole numbers such as 100% are shown without needless decimals.
  const digits = Number.isInteger(value) ? 0 : decimals;
  return `${shown.toFixed(digits)}${suffix}`;
}
