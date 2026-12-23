import { useCallback, useEffect, useState } from 'react';
import API from '../api';

// GET a list from the server. The call-center pages need the connection (they are not offline-first).
//   path = null -> nothing is loaded (e.g. a family is not chosen yet)
export function useServerList(path) {
  const [state, setState] = useState({ rows: [], loading: !!path, error: false });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (!path) return undefined;
    let alive = true;
    API.get(path)
      .then((res) => alive && setState({ rows: res.data.results ?? res.data, loading: false, error: false }))
      .catch(() => alive && setState((s) => ({ ...s, loading: false, error: true })));
    return () => { alive = false; };
  }, [path, tick]);

  return { ...state, reload };
}

export const saveCall = (payload) => API.post('/call-logs/', payload);

// "2026-11-24" in the user's own time zone (what the report calls a day)
export const todayKey = () => new Date().toLocaleDateString('en-CA');

// counts of today's calls from a list of call_logs rows
export function tally(rows) {
  const out = { updated: 0, callback: 0, busy: 0, no_answer: 0, refused: 0, total: rows.length, families: new Set(rows.map((r) => r.family_id)).size };
  for (const r of rows) if (r.outcome in out) out[r.outcome] += 1;
  return out;
}

export const timeOf = (iso) => new Date(iso).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' });
export const dayOf = (iso) => new Date(iso).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
