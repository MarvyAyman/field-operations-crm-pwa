import { useCallback, useEffect, useState } from 'react';
import API from './api';

const SEEN_KEY = 'notif_seen';

const readSeen = () => { try { return JSON.parse(localStorage.getItem(SEEN_KEY)) || {}; } catch { return {}; } };
const writeSeen = (seen) => { try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch { /* private window: the dot just comes back */ } };

const keyOf = (r) => `${r.date}|${r.caller_id}`;

// The admin's notifications = the call center's daily reports (one per day per caller, last 14 days).
// A report is "new" until it is opened, and again when more calls are added to it later the same day.
export function useCallNotifications(enabled) {
  const [items, setItems] = useState([]);
  const [seen, setSeen] = useState(readSeen);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    API.get('/call-report/?days=14')
      .then((res) => { if (alive) { setItems(res.data); setError(false); } })
      .catch(() => alive && setError(true)); // offline: no notifications, nothing breaks
    return () => { alive = false; };
  }, [enabled]);

  const isNew = useCallback((r) => seen[keyOf(r)] !== r.total, [seen]);
  const markSeen = useCallback(() => {
    const next = { ...readSeen(), ...Object.fromEntries(items.map((r) => [keyOf(r), r.total])) };
    writeSeen(next);
    setSeen(next);
  }, [items]);

  return { items, error, isNew, unseen: items.filter(isNew).length, markSeen };
}
