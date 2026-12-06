// Logic of "المتناولون" (no screens here): the communion follow-up list, its filters and counts.
// A row of communion_members = one person on the list; each communion is a person_events row with kind 'communion'.
import { areaLabel, personPhones, searchKey } from '../data.js';
import { KIND, monthStart, monthsAgo, todayIso, PAGE_SIZE } from '../confession/confessors.js';

export { PAGE_SIZE };
export const REASONS = [
  { key: 'deceased', label: 'تنيّح', hint: 'انتقل إلى الأخدار السماوية' },
  { key: 'recovered', label: 'خفّ ونزل للكنيسة', hint: 'تحسّنت صحته ولم يعد يحتاج مناولة بالبيت' },
];
export const reasonLabel = (key) => REASONS.find((r) => r.key === key)?.label || '';

// "٣ أشخاص" / "١٨ شخصًا" / "شخص واحد"
export function personsLabel(n) {
  if (n === 1) return 'شخص';
  if (n === 2) return 'شخصان';
  return n >= 3 && n <= 10 ? 'أشخاص' : 'شخصًا';
}
export const num = (n) => Number(n).toLocaleString('ar-EG');

let lastBuild = null;

// One row per person on the list (active and archived). Cached while the tables are the same arrays.
export function buildCommunion(data) {
  const deps = [data.communion_members, data.people, data.families, data.buildings, data.streets, data.areas, data.person_events];
  if (lastBuild && lastBuild.deps.every((d, i) => d === deps[i])) return lastBuild.rows;

  const people = new Map(data.people.map((p) => [p.id, p]));
  const families = new Map(data.families.map((f) => [f.id, f]));
  const buildings = new Map(data.buildings.map((b) => [b.id, b]));
  const streets = new Map(data.streets.map((s) => [s.id, s]));
  const areas = new Map(data.areas.map((a) => [a.id, a]));
  const eventsOf = new Map();
  for (const e of data.person_events) {
    if (e.deleted_at || e.kind !== KIND.communion || !e.event_on) continue;
    if (!eventsOf.has(e.person_id)) eventsOf.set(e.person_id, []);
    eventsOf.get(e.person_id).push(e);
  }

  const rows = [];
  for (const m of data.communion_members) {
    const p = people.get(m.person_id);
    if (m.deleted_at || !p || p.deleted_at) continue;
    const family = families.get(p.family_id);
    const area = areas.get(streets.get(buildings.get(family?.building_id)?.street_id)?.area_id);
    const events = (eventsOf.get(p.id) || []).sort((a, b) => b.event_on.localeCompare(a.event_on));
    const phones = personPhones(p);
    const phone = phones[0] || family?.primary_phone || '';
    const where = [family?.family_name && `أسرة ${family.family_name.replace(/^أسرة\s*/, '')}`, area && areaLabel(area)].filter(Boolean).join(' · ');
    rows.push({
      id: p.id, memberId: m.id, member: m, person: p, name: p.full_name || '', where, phone,
      note: m.note || '', archived: m.status === 'archived', reason: m.archive_reason || '', archivedOn: m.archived_on || '',
      events, dates: events.map((e) => e.event_on), last: events[0]?.event_on || '',
      pending: !!m._pending || events.some((e) => e._pending),
      key: searchKey(`${p.full_name} ${family?.family_name || ''} ${area ? areaLabel(area) : ''} ${phones.join(' ')}`),
    });
  }
  rows.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  lastBuild = { deps, rows };
  return rows;
}

// ---------------------------------------------------------------- stats and filters
export function statsOf(active) {
  const start = monthStart();
  const two = monthsAgo(2);
  return {
    thisMonth: active.filter((r) => r.last >= start).length,
    lastTwoMonths: active.filter((r) => r.last && r.last >= two).length,
    total: active.length,
  };
}

export const PERIODS = [
  { key: 'all', label: 'الكل' },
  { key: 'two', label: 'آخر شهرين' },
  { key: 'late', label: 'متأخرون' },       // no communion in the last two months (or never)
  { key: 'range', label: 'من تاريخ إلى تاريخ' },
];

export function filterRows(rows, { q, period, from, to }) {
  const needle = searchKey(q || '');
  const two = monthsAgo(2);
  return rows.filter((r) => {
    if (needle && !r.key.includes(needle)) return false;
    if (period === 'two') return r.last && r.last >= two;
    if (period === 'late') return !r.last || r.last < two;
    if (period === 'range' && (from || to)) return r.dates.some((d) => (!from || d >= from) && (!to || d <= to));
    return true;
  });
}

export { todayIso };
