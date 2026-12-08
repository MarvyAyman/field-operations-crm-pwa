import { MapPin, Users } from 'lucide-react';
import ChaliceIcon from '../components/ChaliceIcon.jsx';
import { addressLookup, searchKey } from '../data.js';

// "مواعيدي": the planned visits / meetings / communions of the logged-in member (the server only sends me my own).
export const KINDS = {
  visit: { label: 'زيارة', Icon: MapPin, dot: 'bg-gold', pill: 'bg-gold/25 text-amber-800', box: 'bg-gold/20 text-amber-700' },
  meeting: { label: 'اجتماع', Icon: Users, dot: 'bg-navy', pill: 'bg-navy/10 text-navy', box: 'bg-navy/10 text-navy' },
  communion: { label: 'مناولة', Icon: ChaliceIcon, dot: 'bg-maroon', pill: 'bg-maroon/10 text-maroon', box: 'bg-maroon/10 text-maroon' },
};
export const KIND_ORDER = ['visit', 'meeting', 'communion'];

// 'HH:MM' (the server sends 'HH:MM:SS')
export const hhmm = (t) => (t ? String(t).slice(0, 5) : '');

// "٩:٣٠ ص"
export const timeLabel = (t) => {
  const v = hhmm(t);
  if (!v) return '';
  const [h, m] = v.split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' });
};

// the next half hour from now, a handy default for a new appointment
export const nextHalfHour = () => {
  const d = new Date(Date.now() + 30 * 60000);
  d.setMinutes(d.getMinutes() < 30 ? 0 : 30, 0, 0);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

// by time of day (no time = last), then by name
export const byTime = (a, b) => (hhmm(a.starts_time) || '99:99').localeCompare(hhmm(b.starts_time) || '99:99') || String(a.title || '').localeCompare(String(b.title || ''), 'ar');

// appointments grouped by day ('YYYY-MM-DD'), deleted ones left out
export function groupByDay(rows) {
  const map = new Map();
  for (const a of rows) {
    if (a.deleted_at || !a.starts_on) continue;
    if (!map.has(a.starts_on)) map.set(a.starts_on, []);
    map.get(a.starts_on).push(a);
  }
  for (const list of map.values()) list.sort(byTime);
  return map;
}

// Everyone, ready to search by name / family / address for the communion picker. Rebuilt only when one of the tables changed
// (building it for thousands of people on every key stroke would be slow).
const PERSON_TABLES = ['people', 'families', 'buildings', 'streets', 'areas', 'communion_members'];
let lastIn = null;
let lastIndex = null;
export function cachedPersonIndex(data) {
  if (lastIn && PERSON_TABLES.every((t) => lastIn[t] === data[t])) return lastIndex;
  const addressOf = addressLookup(data);
  const fam = new Map(data.families.map((f) => [f.id, f]));
  const state = new Map();
  for (const m of data.communion_members) if (!m.deleted_at) state.set(m.person_id, m.status);
  lastIndex = data.people.filter((p) => !p.deleted_at).sort((a, b) => String(a.full_name).localeCompare(String(b.full_name), 'ar')).map((p) => {
    const address = addressOf(p.family_id);
    return { p, address, state: state.get(p.id) || '', key: searchKey(`${p.full_name} ${fam.get(p.family_id)?.family_name || ''} ${address}`) };
  });
  lastIn = Object.fromEntries(PERSON_TABLES.map((t) => [t, data[t]]));
  return lastIndex;
}

// people matching every word: those in the communion list first, then archived, then the rest (each in name order, 20 at most)
export function findPeople(index, tokens, limit = 20) {
  const buckets = { active: [], archived: [], '': [] };
  for (const x of index) {
    const b = buckets[x.state];
    if (b.length < limit && tokens.every((t) => x.key.includes(t))) b.push(x);
  }
  return [...buckets.active, ...buckets.archived, ...buckets['']].slice(0, limit);
}
