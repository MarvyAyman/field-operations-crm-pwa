import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useAuth } from './auth.jsx';
import { getAll, getOutboxCounts, LOCAL_CHANGE_EVENT } from './db';

// ---------------------------------------------------------------
// Which lookup_values lists are used where.
// A lookup is matched by its `list_key`. If your list keys are named differently,
// change these two patterns (e.g. /^visit_status$/i).
// ---------------------------------------------------------------
export const LOOKUP = {
  visitStatus: /visit/i,
  relation: /relation/i,
  contract: /contract/i,                         // نوع العقد: ملاك / إيجار
  marital: /marital/i,                           // الحالة الاجتماعية
  confessor: /confess/i,                         // أب الاعتراف
  personStatus: /^(?!.*(visit|marital)).*status/i, // الحالة: مقيم / مسافر / متنيح  (not the visit status)
};

export const inputClass = 'w-full p-3 border rounded-lg bg-white focus:outline-gold';

// UUID made on the device. crypto.randomUUID only exists on https / localhost,
// so fall back to getRandomValues (e.g. when testing over http on a phone).
export function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// YYYY-MM-DD in the phone's own time zone
export const today = () => new Date().toLocaleDateString('en-CA');

// ٠١٢٣ / ۰۱۲۳ -> 0123 (so phone numbers typed with Arabic digits still work and search)
export function toAsciiDigits(text = '') {
  return String(text)
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
}

export const PHONE_PATTERN = /^[0-9+\s-]{7,15}$/;

export function lookupsFor(lookups, pattern) {
  return lookups
    .filter((l) => l.active !== false && pattern.test(l.list_key || ''))
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
}

// the person columns that PersonFields edits -> ready for the database
export const OTHER = '__other'; // the "آخر..." choice of a list

// what a person form shows for a field the person row does not store 1:1
export function personFormDefault(person, key) {
  if (key === 'confessor_id') return person?.confessor_id || (person?.extra?.confessor_other ? OTHER : '');
  if (key === 'confessor_other') return person?.extra?.confessor_other ?? '';
  // more than one confessor: the first one is the column, the others are a list in extra.confessor_more ([{id}] or [{other}])
  if (key === 'confessor_more') return (person?.extra?.confessor_more || []).map((c) => ({ v: c.id || OTHER, other: c.other || '' }));
  if (key === 'relation_id') return person?.relation_id || (person?.extra?.relation_other ? OTHER : '');
  if (key === 'relation_other') return person?.extra?.relation_other ?? '';
  if (key === 'phone' || key === 'phone2' || key === 'notes' || key === 'membership_no' || key === 'address') return person?.extra?.[key] ?? '';
  return person?.[key] ?? '';
}

// A confessor / relation that is not in the list ("آخر") is kept as text in
// people.extra.confessor_other / people.extra.relation_other.
// `existingExtra` = the person's current extra (other keys are kept).
export function personFieldsFromForm(get, existingExtra = null) {
  const other = get('confessor_id') === OTHER;
  const relOther = get('relation_id') === OTHER;
  const extra = { ...(existingExtra || {}) };
  delete extra.confessor_other;
  delete extra.relation_other;
  delete extra.confessor_more;
  // the person's own phones and notes (only the person form has these inputs; keep what is stored otherwise)
  for (const k of ['phone', 'phone2', 'notes', 'membership_no', 'address']) {
    const v = get(k);
    if (v === undefined || v === null) continue;
    const t = (k === 'notes' || k === 'address') ? String(v).trim() : toAsciiDigits(String(v).trim());
    if (t) extra[k] = t; else delete extra[k];
  }
  const more = (get('confessor_more') || [])
    .map((c) => (c.v === OTHER ? { other: (c.other || '').trim() } : { id: c.v }))
    .filter((c) => c.id || c.other);
  if (more.length) extra.confessor_more = more;
  if (other && get('confessor_other').trim()) extra.confessor_other = get('confessor_other').trim();
  if (relOther && get('relation_other').trim()) extra.relation_other = get('relation_other').trim();
  return {
    gender: get('gender') || null,
    relation_id: relOther ? null : (get('relation_id') || null),
    status_id: get('status_id') || null,
    marital_status_id: get('marital_status_id') || null,
    job: get('job').trim() || null,
    confessor_id: other ? null : (get('confessor_id') || null),
    birth_date: get('birth_date') || null,
    extra: Object.keys(extra).length ? extra : null,
  };
}

// "ابونا فلان، ابونا علان" : every confessor of a person (the main one, then the others)
export function confessorNames(person, lookups) {
  const byId = new Map(lookups.map((l) => [l.id, l]));
  const name = (id) => { const l = byId.get(id); return l ? lookupLabel(l, person.gender) : ''; };
  return [
    name(person.confessor_id) || person.extra?.confessor_other,
    ...(person.extra?.confessor_more || []).map((c) => (c.id ? name(c.id) : c.other)),
  ].filter(Boolean);
}

// The label of a lookup value (feminine form for a woman, when the list has one)
export const lookupLabel = (l, gender) => (gender === 'female' && l.label_f) || l.label;

// Next person number inside a family: 1, 2, 3 ... (hidden from the user)
export function nextPersonNo(people, familyId) {
  const nums = people
    .filter((p) => p.family_id === familyId)
    .map((p) => parseInt(p.person_no, 10))
    .filter(Number.isFinite);
  return String(Math.max(0, ...nums) + 1);
}

// ---- Arabic-friendly search key: أ/إ/آ=ا ، ي=ى ، ة=ه ، ؤ=و ، ئ=ي ، no tashkeel / tatweel, Arabic digits -> 0-9, lower case
export function searchKey(text) {
  return toAsciiDigits(String(text ?? ''))
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ىی]/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

// "منطقة 7" for our own areas, the church name for another church's area
export const areaLabel = (a) => (a?.kind === 'other_church' ? (a.name || 'كنيسة') : `منطقة ${a?.area_no ?? ''}`);

export const buildingLabel = (b) =>
  `مبنى ${b.house_no ?? ''}${b.direction ? ` — ${b.direction}` : ''}`.trim();

// Short address of a family for lists: "مبنى 12 · شارع برج · منطقة 3".
// A building without a number ("غير محدد") is described by its direction / notes instead (cut short), whichever is written.
const NO_VALUE = /^(غير محدد|بدون رقم|بدون شارع)$/;
const known = (t) => (t && !NO_VALUE.test(String(t).trim()) ? String(t).trim().replace(/\s+/g, ' ') : '');
const cut = (t, n = 28) => (t.length > n ? `${t.slice(0, n).trim()}…` : t);
export function shortAddress({ building, street, area }) {
  const house = known(building?.house_no);
  const hint = house ? '' : cut(known(building?.direction) || known(building?.notes));
  const streetName = known(street?.name);
  return [
    house ? `مبنى ${house}` : hint,
    streetName && (/^شارع/.test(streetName) ? streetName : `شارع ${streetName}`),
    area && areaLabel(area),
  ].filter(Boolean).join(' · ');
}

// -> (familyId) => short address, built once for a set of tables (families, buildings, streets, areas)
export function addressLookup(data) {
  const families = new Map(data.families.map((f) => [f.id, f]));
  const buildings = new Map(data.buildings.map((b) => [b.id, b]));
  const streets = new Map(data.streets.map((s) => [s.id, s]));
  const areas = new Map(data.areas.map((a) => [a.id, a]));
  return (familyId) => {
    const building = buildings.get(families.get(familyId)?.building_id);
    const street = streets.get(building?.street_id);
    return shortAddress({ building, street, area: areas.get(street?.area_id) });
  };
}

// crumbs for a place: area / street / building that are known (a moved family may have fewer)
export function placeCrumbs({ area, street, building }) {
  return [
    { to: '/', home: true },
    area && { to: `/area/${area.id}`, label: areaLabel(area) },
    street && { to: `/street/${street.id}`, label: street.name },
    building && { to: `/building/${building.id}`, label: buildingLabel(building) },
  ].filter(Boolean);
}

// family id -> date of its newest visit (computed from the local visits)
export function lastVisitByFamily(visits) {
  const map = new Map();
  for (const v of visits) {
    if (!v.visited_on) continue;
    const current = map.get(v.family_id);
    if (!current || v.visited_on > current) map.set(v.family_id, v.visited_on);
  }
  return map;
}

// only the fields that really changed (so an edit sends the smallest possible update)
export function diffPatch(original, fields) {
  const patch = {};
  for (const [key, value] of Object.entries(fields)) {
    const before = original?.[key] ?? null;
    const same = value && typeof value === 'object' ? JSON.stringify(before) === JSON.stringify(value) : before === value;
    if (!same) patch[key] = value;
  }
  return patch;
}

// ---------------------------------------------------------------
// React hooks that read the local database
// ---------------------------------------------------------------

// ---- shared table cache -------------------------------------------------------------------------------------------
// Every screen used to re-read its tables from IndexedDB on mount and show "loading" until that finished (the delay
// grows with the data). Now the rows are kept in memory: a screen opened a second time renders at once from the cache,
// while a background refresh runs only when something changed (a local edit or a sync).
let localVersion = 0;
let storeRev = 0;
const cache = new Map(); // table -> { rows, v }
const inflight = new Map(); // `${table}@${v}` -> Promise
const listeners = new Set();
// per-table versions: a screen re-reads only the tables that really changed (re-reading all of them on every tap made the
// app slow once the data grew). `allVer` = something changed everywhere (or a table is unknown).
let allVer = 0;
const tableVer = new Map();
// the version of a table: only a real change to THAT table (or to everything) makes a screen re-read it.
// (the sync counter used to be part of this, so every sync made every screen re-read every table it shows)
const verOf = (table) => `${allVer}:${tableVer.get(table) || 0}`;
if (typeof window !== 'undefined') {
  window.addEventListener(LOCAL_CHANGE_EVENT, (e) => { // registered first, so it runs before the hooks' own listeners
    localVersion += 1;
    const tables = e.detail?.tables;
    if (!tables) allVer += 1;
    else tables.forEach((t) => tableVer.set(t, (tableVer.get(t) || 0) + 1));
  });
}
// Reads the big tables into the cache in the background (while the user is on a light screen), one at a time and only when the
// browser is idle, so the heavy screens (المتناولون / سجل الاعتراف) open at once instead of showing "loading" on the first visit.
// Only tables that are not in the cache yet are read; later changes are refreshed by the screens themselves.
const idle = (fn) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(fn, { timeout: 4000 }) : setTimeout(fn, 300));
let prewarming = false;
export function prewarmTables(names) {
  if (prewarming) return;
  const todo = names.filter((n) => !cache.has(n));
  if (!todo.length) return;
  prewarming = true;
  const next = () => {
    const n = todo.shift();
    if (!n) { prewarming = false; return; }
    if (cache.has(n)) { idle(next); return; }
    fetchTable(n, verOf(n)).finally(() => idle(next));
  };
  idle(next);
}
const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const getRev = () => storeRev;

let seqCounter = 0;
function fetchTable(table, v) {
  const k = `${table}@${v}`;
  if (!inflight.has(k)) {
    const seq = (seqCounter += 1); // a slow, older read must never overwrite the result of a newer one
    inflight.set(k, getAll(table).then((rows) => {
      inflight.delete(k);
      if (seq < (cache.get(table)?.seq || 0)) return;
      cache.set(table, { rows, v, seq });
      storeRev += 1;
      listeners.forEach((fn) => fn());
    }).catch((e) => { inflight.delete(k); console.error(e); }));
  }
  return inflight.get(k);
}

// Re-runs `callback` whenever the server was synced OR something changed on this device
function useLocalRefresh() {
  const { syncVersion } = useAuth();
  const [, setTick] = useState(0);

  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    window.addEventListener(LOCAL_CHANGE_EVENT, bump);
    return () => window.removeEventListener(LOCAL_CHANGE_EVENT, bump);
  }, []);

  return `${syncVersion}:${localVersion}`;
}

// const { data, loading } = useTables(['families', 'visits'])  ->  data.families, data.visits
export function useTables(names) {
  const v = useLocalRefresh();
  const { syncVersion } = useAuth();
  const key = names.join(',');
  const rev = useSyncExternalStore(subscribe, getRev);

  useEffect(() => {
    const list = key.split(',');
    const stale = list.filter((n) => cache.get(n)?.v !== verOf(n));
    if (stale.length) Promise.all(stale.map((n) => fetchTable(n, verOf(n))));
  }, [key, v, syncVersion]);

  return useMemo(() => {
    const list = key.split(',');
    const ready = list.every((n) => cache.has(n));
    return { data: Object.fromEntries(list.map((n) => [n, cache.get(n)?.rows || []])), loading: !ready };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, rev]);
}

// { pending, failed } = changes waiting to be sent / rejected by the server
export function useOutboxCounts() {
  const version = useLocalRefresh();
  const [counts, setCounts] = useState({ pending: 0, failed: 0 });

  useEffect(() => {
    let cancelled = false;
    getOutboxCounts()
      .then((c) => { if (!cancelled) setCounts(c); })
      .catch(console.error);
    return () => { cancelled = true; };
  }, [version]);

  return counts;
}

// family members in their paper-list order: member number 1 (the head), 2 (wife), 3... ; numberless ones last, by name
export function sortPeople(people) {
  const n = (p) => { const v = parseInt(toAsciiDigits(String(p.person_no ?? '')), 10); return Number.isNaN(v) ? Infinity : v; };
  return [...people].sort((a, b) => n(a) - n(b) || (a.full_name || '').localeCompare(b.full_name || '', 'ar'));
}

// the person's own numbers (phone, phone2), digits normalised, no duplicates
export function personPhones(person) {
  const out = [];
  for (const k of ['phone', 'phone2']) {
    const v = toAsciiDigits(String(person?.extra?.[k] ?? '')).trim();
    if (v && !out.includes(v)) out.push(v);
  }
  return out;
}

// 01012345678 / +20 101 234 5678 / 0020... -> 201012345678 (WhatsApp wants the country code, digits only; Egypt by default)
export function waNumber(raw) {
  let d = toAsciiDigits(String(raw ?? '')).replace(/[^\d+]/g, '');
  const plus = d.startsWith('+');
  d = d.replace(/\D/g, '');
  if (plus) return d;
  if (d.startsWith('00')) return d.slice(2);
  if (d.startsWith('0')) return `20${d.slice(1)}`;
  return d;
}

// can WhatsApp reach this number? Egyptian mobiles (010 / 011 / 012 / 015 + 8 digits) and international numbers; not landlines (e.g. 040…, 02…)
export function isMobile(raw) {
  const text = toAsciiDigits(String(raw ?? '')).trim();
  const intl = text.startsWith('+') || text.replace(/\D/g, '').startsWith('00');
  let d = text.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('20') && (intl || d.length === 12)) return /^1[0125]\d{8}$/.test(d.slice(2));   // Egyptian, with country code
  if (intl) return d.length >= 8;                                                                  // another country
  return /^0?1[0125]\d{8}$/.test(d);
}
