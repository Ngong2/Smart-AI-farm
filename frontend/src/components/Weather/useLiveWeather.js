import { useEffect, useRef, useState } from 'react';

export const weatherRefreshMinutes = 5;
const refreshEvery = weatherRefreshMinutes * 60 * 1000;

export function useLiveWeather(load, refresh = load) {
  const [state, setState] = useState(null);
  const run = useRef(null);

  useEffect(() => {
    let activeRequest;
    let cancelled = false;
    let hasData = false;
    let nextCheckAt = 0;
    let timer;

    async function check() {
      if (cancelled || activeRequest) return;
      window.clearTimeout(timer);
      activeRequest = new AbortController();

      setState((previous) => ({
        ...(previous?.load === load ? previous : {}),
        load,
        updating: true,
      }));

      try {
        const response = await (hasData ? refresh : load)(activeRequest.signal);
        hasData = true;
        if (!cancelled) setState({ load, data: response.data, checkedAt: Date.now(), updating: false });
      } catch (error) {
        if (!cancelled) {
          setState((previous) => ({
            ...previous,
            error: error.response?.data?.message || 'Unable to check WeatherAPI.com. Try again shortly.',
            updating: false,
          }));
        }
      } finally {
        activeRequest = null;
        if (!cancelled) {
          nextCheckAt = Date.now() + refreshEvery;
          timer = window.setTimeout(() => {
            if (!document.hidden) check();
          }, refreshEvery);
        }
      }
    }

    function checkWhenVisible() {
      if (!document.hidden && Date.now() >= nextCheckAt) check();
    }

    run.current = check;
    document.addEventListener('visibilitychange', checkWhenVisible);
    check();
    return () => {
      cancelled = true;
      activeRequest?.abort();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', checkWhenVisible);
      run.current = null;
    };
  }, [load, refresh]);

  const result = state?.load === load ? state : null;
  return {
    ...result,
    loading: !result || (!result.data && result.updating),
    updating: result?.updating ?? true,
    reload: () => run.current?.(),
  };
}
