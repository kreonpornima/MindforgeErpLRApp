import { useState, useCallback, useRef } from 'react';

/**
 * Lazy dropdown list — nothing is fetched until load() is called, which the
 * screens wire to CustomDropdown's `onOpen` so the API call happens on the first
 * tap instead of on screen mount.
 *
 * The result is cached only on success, so a failed/empty call is retried the
 * next time the dropdown is opened. Concurrent opens share one in-flight promise.
 *
 *   const godown = useLazyList(service.fetchGodownData);
 *   <CustomDropdown data={godown.data} loading={godown.loading} onOpen={godown.load} />
 *
 * @param fetcher  async () => ({ success, data }) or async () => [...] — the
 *                 services use both shapes. Must be a stable reference (a service
 *                 method or a module-level function), not an inline arrow.
 * @param label    optional name used in the console on error
 */
export const useLazyList = (fetcher, label = 'dropdown') => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const loadedRef = useRef(false);
  const inFlightRef = useRef(null);

  const load = useCallback(() => {
    if (loadedRef.current) return Promise.resolve();
    if (inFlightRef.current) return inFlightRef.current;

    setLoading(true);
    inFlightRef.current = (async () => {
      try {
        const res = await fetcher();
        // Some services resolve to { success, data }, others straight to an array.
        if (Array.isArray(res)) {
          setData(res);
          loadedRef.current = true;
        } else if (res?.success) {
          setData(res.data || []);
          loadedRef.current = true;
        }
      } catch (e) {
        console.error(`[lazyList] ${label} load error:`, e);
      } finally {
        setLoading(false);
        inFlightRef.current = null;
      }
    })();
    return inFlightRef.current;
  }, [fetcher, label]);

  // Drop the cache so the next open refetches (e.g. after a save/reset).
  const reset = useCallback(() => {
    loadedRef.current = false;
    inFlightRef.current = null;
    setData([]);
  }, []);

  return { data, loading, load, reset };
};

export default useLazyList;
