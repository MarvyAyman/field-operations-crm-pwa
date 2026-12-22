import { useCallback, useEffect, useState } from 'react';
import API from './api';

const SEEN_KEY = 'notif_seen';
const PREFS_KEY = 'notif_prefs';
const PREFS_EVENT = 'notif-prefs-changed';

const readSeen = () => { try { return JSON.parse(localStorage.getItem(SEEN_KEY)) || {}; } catch { return {}; } };
const writeSeen = (seen) => { try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch { /* private window: the dot just comes back */ } };

// What the admin wants in the bell (kept on this device).
//   summary  : the call center's daily «تحديث الأسر» reports
//   notices  : the daily «افتقاد الأسر» phone-call reports (telling families the priest visits today) — off until subscribed
//   activity : who moved or deleted a family / building / street
export const DEFAULT_PREFS = { summary: true, notices: false, activity: true };
export const readPrefs = () => { try { return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS_KEY)) }; } catch { return { ...DEFAULT_PREFS }; } };
export const savePref = (key, value) => {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify({ ...readPrefs(), [key]: value })); } catch { /* private window */ }
  window.dispatchEvent(new Event(PREFS_EVENT));
};
export function useNotificationPrefs() {
  const [prefs, setPrefs] = useState(readPrefs);
  useEffect(() => {
    const on = () => setPrefs(readPrefs());
    window.addEventListener(PREFS_EVENT, on);
    return () => window.removeEventListener(PREFS_EVENT, on);
  }, []);
  return [prefs, (key, value) => { savePref(key, value); setPrefs(readPrefs()); }];
}

// every item: { type, key, total (changes when more is added to it), at (sort), ...the row }
const asItems = {
  summary: (rows) => rows.map((r) => ({ ...r, type: 'summary', key: `${r.date}|${r.caller_id}`, total: r.total, at: `${r.date}T12:00:00` })),
  notice: (rows) => rows.map((r) => ({ ...r, type: 'notice', key: `n|${r.date}|${r.caller_id}`, total: r.total, at: `${r.date}T12:00:00` })),
  activity: (rows) => rows.map((r) => ({ ...r, type: 'activity', key: `a|${r.id}`, total: r.count })),
};

// The admin's notifications: the call center's daily reports, the «افتقاد الأسر» call reports and the activity feed
// (last 14 days, only the kinds switched on in the account menu). An item is "new" until the list is opened,
// and again when more is added to it later (more calls that day, more families in the same move).
export function useCallNotifications(enabled) {
  const [prefs] = useNotificationPrefs();
  const [loaded, setLoaded] = useState({ summary: [], notice: [], activity: [] });
  const [seen, setSeen] = useState(readSeen);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    const get = (on, url, name) => (on
      ? API.get(url).then((res) => ({ name, rows: res.data })).catch(() => ({ name, rows: [], failed: true }))
      : Promise.resolve({ name, rows: [] }));
    Promise.all([
      get(prefs.summary, '/call-report/?days=14', 'summary'),
      get(prefs.notices, '/desk/notice-report/?days=14', 'notice'),
      get(prefs.activity, '/activity/?days=14', 'activity'),
    ]).then((all) => {
      if (!alive) return;
      setLoaded(Object.fromEntries(all.map((x) => [x.name, x.rows])));
      setError(all.some((x) => x.failed));
    });
    return () => { alive = false; };
  }, [enabled, prefs.summary, prefs.notices, prefs.activity]);

  const items = Object.entries(loaded)
    .flatMap(([name, rows]) => (Array.isArray(rows) ? asItems[name](rows) : []))
    .sort((a, b) => String(b.at).localeCompare(String(a.at)));

  const isNew = useCallback((r) => seen[r.key] !== r.total, [seen]);
  const markSeen = useCallback(() => {
    const next = { ...readSeen(), ...Object.fromEntries(items.map((r) => [r.key, r.total])) };
    writeSeen(next);
    setSeen(next);
  }, [items]);

  return { items, error, isNew, unseen: items.filter(isNew).length, markSeen };
}
