import { useEffect, useRef, useState } from 'react';
import { mergeEvents, readEvents } from '../utils/eventLog.js';

// Remembers the events of the simulator while the page is open.
export function useEventLog(simulation) {
  const [log, setLog] = useState([]);
  const previous = useRef(null);

  useEffect(() => {
    if (!simulation) return;
    const events = readEvents(simulation, previous.current);
    previous.current = { mode: simulation.mode, receivedAt: Date.now() };
    setLog((current) => mergeEvents(current, events));
  }, [simulation]);

  return log;
}
