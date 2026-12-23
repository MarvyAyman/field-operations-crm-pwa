// Logic of "أولادي في الاعتراف" (no screens here): who is a confessor, filters, counts, export.
// A confessor = any living person whose main confessor (confessor_id) is one of the priests of the list.
import { areaLabel, lookupsFor, LOOKUP, personPhones, searchKey } from '../data.js';

export const PAGE_SIZE = 15;
export const KIND = { confession: 'confession', communion: 'communion' };

// the main priests = the active values of the confessor list
export const priestsOf = (lookups) => lookupsFor(lookups, LOOKUP.confessor);

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayIso = () => iso(new Date());
export const monthStart = (now = new Date()) => iso(new Date(now.getFullYear(), now.getMonth(), 1));
export const monthsAgo = (n, now = new Date()) => iso(new Date(now.getFullYear(), now.getMonth() - n, now.getDate()));
export const yearAgo = (now = new Date()) => iso(new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()));

export const fmtDate = (d) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('ar-EG', { day: 'numeric', month: 'numeric', year: 'numeric' }) : '');

// ---------------------------------------------------------------- rows
let lastBuild = null;

// One row per confessor, newest data only. Cached while the tables are the same arrays (fast on every re-render).
export function buildConfessors(data) {
  const deps = [data.people, data.families, data.buildings, data.streets, data.areas, data.person_events, data.lookup_values];
  if (lastBuild && lastBuild.deps.every((d, i) => d === deps[i])) return lastBuild.rows;

  const priests = new Map(priestsOf(data.lookup_values).map((l) => [l.id, l]));
  const deceased = new Set(data.lookup_values.filter((l) => LOOKUP.personStatus.test(l.list_key || '') && l.label === 'متنيح').map((l) => l.id));
  const families = new Map(data.families.map((f) => [f.id, f]));
  const buildings = new Map(data.buildings.map((b) => [b.id, b]));
  const streets = new Map(data.streets.map((s) => [s.id, s]));
  const areas = new Map(data.areas.map((a) => [a.id, a]));
  // the family's number belongs to the head only: another member must never show it as his own
  const lookupById = new Map(data.lookup_values.map((l) => [l.id, l]));
  const isHead = (p) => lookupById.get(p.relation_id)?.label === 'رب الأسرة' || String(p.person_no).trim() === '1';

  const eventsOf = new Map();
  for (const e of data.person_events) {
    if (e.deleted_at || e.kind !== KIND.confession || !e.event_on) continue;
    if (!eventsOf.has(e.person_id)) eventsOf.set(e.person_id, []);
    eventsOf.get(e.person_id).push(e);
  }

  const rows = [];
  for (const p of data.people) {
    if (p.deleted_at || !priests.has(p.confessor_id) || deceased.has(p.status_id)) continue;
    const family = families.get(p.family_id);
    if (family?.moved) continue;
    const building = buildings.get(family?.building_id);
    const street = streets.get(building?.street_id);
    const area = areas.get(street?.area_id);
    const events = (eventsOf.get(p.id) || []).sort((a, b) => b.event_on.localeCompare(a.event_on));
    const phone = personPhones(p)[0] || (family && isHead(p) ? family.primary_phone : '') || '';
    const address = {
      area: area ? areaLabel(area) : '', street: street?.name || '', house: building?.house_no || '', direction: building?.direction || '',
      floor: family?.floor_no || '', apartment: family?.apartment_no || '', buildingNotes: building?.notes || '',
      free: family ? '' : (p.extra?.address || ''),
    };
    rows.push({
      id: p.id, person: p, name: p.full_name || '', familyName: family?.family_name || '',
      priestId: p.confessor_id, priestName: priests.get(p.confessor_id).label,
      phone, address, events, dates: events.map((e) => e.event_on), last: events[0]?.event_on || '',
      pending: events.some((e) => e._pending) || !!p._pending,
      key: searchKey(`${p.full_name} ${personPhones(p).join(' ')} ${p.extra?.membership_no || ''} ${family?.family_name || ''}`),
    });
  }
  rows.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  lastBuild = { deps, rows };
  return rows;
}

// ---------------------------------------------------------------- filters
export const PERIODS = [
  { key: 'all', label: 'الكل' },
  { key: 'month', label: 'هذا الشهر' },
  { key: 'stale', label: 'لم يعترفوا منذ شهرين+' },
  { key: 'range', label: 'فترة محددة' },
];

// priest + search text (the stat cards are counted on this)
export function baseFilter(rows, { priestId, q }) {
  const needle = searchKey(q || '');
  return rows.filter((r) => (!priestId || r.priestId === priestId) && (!needle || r.key.includes(needle)));
}

// the date range the "عدد الاعترافات" column counts in: the chosen period, or the last year when there is none
export function countRange({ period, from, to }) {
  if (period === 'month') return { from: monthStart(), to: todayIso() };
  if (period === 'range' && (from || to)) return { from: from || '0000-00-00', to: to || '9999-99-99' };
  return { from: yearAgo(), to: todayIso() };
}

export const countIn = (row, range) => row.dates.filter((d) => d >= range.from && d <= range.to).length;

export function periodFilter(rows, { period, from, to }) {
  if (period === 'month') { const r = countRange({ period }); return rows.filter((x) => countIn(x, r) > 0); }
  if (period === 'stale') { const limit = monthsAgo(2); return rows.filter((x) => !x.last || x.last < limit); }
  if (period === 'range' && (from || to)) { const r = countRange({ period, from, to }); return rows.filter((x) => countIn(x, r) > 0); }
  return rows;
}

export function statsOf(rows) {
  const month = countRange({ period: 'month' });
  const limit = monthsAgo(2);
  return {
    total: rows.length,
    thisMonth: rows.filter((r) => countIn(r, month) > 0).length,
    stale: rows.filter((r) => !r.last || r.last < limit).length,
  };
}

// ---------------------------------------------------------------- export (Excel .xlsx)
export const NOT_SET = 'لم يحدد';
export const addressText = (a) => [a.area, a.street, a.house && `مبنى ${a.house}`, a.direction, a.floor && `الدور ${a.floor}`, a.apartment && `شقة ${a.apartment}`, a.buildingNotes, a.free].filter(Boolean).join(' - ');

// In the file a date is written out with the month's name and the year («٢٠ ديسمبر ٢٠٢٦»): a plain 20/12/2026 in a right-to-left cell can be cut or read in a different order
const longDate = (d) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
// Required columns: name, last confession, count in the range, and ALL the confession dates inside the range (the filter in use). Address and phone are optional.
const datesIn = (row, range) => row.dates.filter((d) => d >= range.from && d <= range.to).sort();
export async function downloadXlsx(rows, range, { address = false, phone = false } = {}, filename, yearly = false) {
  const { default: writeXlsxFile } = await import('write-excel-file/universal');
  const head = ['الاسم', 'تاريخ آخر اعتراف', yearly ? `عدد الاعترافات خلال سنة ${new Date().getFullYear()}` : `عدد الاعترافات (${fmtDate(range.from) || 'البداية'} - ${fmtDate(range.to)})`, 'تواريخ الاعتراف في الفترة'];
  if (address) head.push('العنوان');
  if (phone) head.push('التليفون');
  const hcell = (value) => ({ value, fontWeight: 'bold', backgroundColor: '#E8DDB5', alignVertical: 'center' });
  const body = rows.map((r) => {
    const n = countIn(r, range);
    const line = [{ value: r.name }, { value: longDate(r.last) }, n ? { value: n, type: Number } : { value: '' }, { value: datesIn(r, range).map(longDate).join('\n'), wrap: true, alignVertical: 'top' }];  // blank when none; one date per line
    if (address) line.push({ value: addressText(r.address) });
    if (phone) line.push({ value: r.phone || '' });
    return line;
  });
  const widths = [28, 22, 26, 24, 46, 16];
  const blob = await writeXlsxFile([head.map(hcell), ...body], { columns: head.map((_, i) => ({ width: widths[i] })), rightToLeft: true }).toBlob();
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// تقرير_الاعتراف_<الأب>_<السنة أو الفترة>.xlsx
export function reportName(priest, range, isDefault) {
  const clean = (t) => String(t).trim().replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '_');
  const when = isDefault ? `آخر_سنة_${todayIso().slice(0, 4)}` : `${range.from === '0000-00-00' ? 'البداية' : range.from}_إلى_${range.to === '9999-99-99' ? 'اليوم' : range.to}`;
  return `تقرير_الاعتراف_${clean(priest || 'كل_الآباء')}_${when}.xlsx`;
}
