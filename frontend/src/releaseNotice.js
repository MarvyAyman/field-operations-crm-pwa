// Which updates a person is told about. public/releases.json holds one entry per role (admin / servant / caller);
// the banner shows only when the entry of MY role has a version I have not accepted yet.
const KEY = (role) => `seen_release_${role}`;

export function entryFor(releases, role) {
  return releases?.[role] || releases?.default || null;
}

export function shouldNotify(entry, seen) {
  return Boolean(entry?.version) && entry.version !== seen;
}

export function readSeen(role) {
  try { return localStorage.getItem(KEY(role)); } catch { return null; }
}

export function markSeen(role, version) {
  try { localStorage.setItem(KEY(role), version); } catch { /* private mode: it will just ask again */ }
}

// never cached: the point is to see the newest one
export async function fetchReleases() {
  const res = await fetch(`/releases.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error('releases.json');
  return res.json();
}
