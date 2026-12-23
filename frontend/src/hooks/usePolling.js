import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';

// Loads `path` now and again every `intervalMs`. The next request is planned
// only after the previous one has finished, so slow answers never pile up.
export function usePolling(path, intervalMs) {
  const [data, setData] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null); // when `data` arrived
  const [error, setError] = useState(null);
  const currentPath = useRef(path);

  const reload = useCallback(async () => {
    try {
      const result = await api(path);
      if (currentPath.current !== path) return; // the page moved on meanwhile
      setData(result);
      setUpdatedAt(Date.now());
      setError(null);
    } catch (err) {
      if (currentPath.current === path) setError(err);
    }
  }, [path]);

  useEffect(() => {
    currentPath.current = path;
    let timer;
    let active = true;

    async function loop() {
      await reload();
      if (active) timer = setTimeout(waitUntilVisible, intervalMs);
    }
    // Do not load anything while the browser tab is in the background.
    function waitUntilVisible() {
      if (document.hidden) timer = setTimeout(waitUntilVisible, 1000);
      else loop();
    }

    loop();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [path, intervalMs, reload]);

  return { data, updatedAt, error, reload };
}
