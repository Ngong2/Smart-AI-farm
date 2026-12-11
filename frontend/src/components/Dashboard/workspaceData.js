import { useEffect, useState } from 'react';

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (!Number.isFinite(+date)) return '—';
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'Africa/Nairobi' }).format(date);
}

export function useWorkspaceData(load) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    let current = true;
    async function fetchData() {
      try {
        const response = await load();
        if (current) setResult({ load, version, data: response.data, hasMore: response.hasMore, error: '' });
      } catch (error) {
        if (current) setResult({ load, version, error: error.response?.data?.message || 'Could not load data. Check your connection and try again.' });
      }
    }
    fetchData();
    return () => { current = false; };
  }, [load, version]);
  const ready = result?.load === load && result?.version === version;
  return {
    ...(ready ? result : {}),
    loading: !ready,
    reload: () => setVersion((current) => current + 1),
  };
}
