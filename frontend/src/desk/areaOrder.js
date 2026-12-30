import { buildingLabel, toAsciiDigits } from '../data.js';
import { familyUpdates } from './updateInfo.js';

// natural order of text with numbers (2 before 10), Arabic digits included
const nat = (a, b) => toAsciiDigits(String(a ?? '')).localeCompare(toAsciiDigits(String(b ?? '')), 'ar', { numeric: true });
const byPlace = (x, y) => nat(x.street, y.street) || nat(x.b.house_no, y.b.house_no) || nat(x.f.floor_no, y.f.floor_no) || nat(x.f.apartment_no, y.f.apartment_no) || nat(x.f.family_name, y.f.family_name);

// The families of one area in the order they are called: the OLDEST update first (never updated = first of all);
// families with the same date go in the order of the place: street, building, floor, apartment.
// Used by the area list AND as the queue of «جلب الأسرة التالية» when a family is opened from somewhere else (search, log, today).
export function areaRows(data, updateRows, areaId) {
  const upd = familyUpdates(data.families, updateRows, data.visits);
  const last = new Map([...upd].map(([id, u]) => [id, u.last]));
  const lastBy = new Map([...upd].map(([id, u]) => [id, u.by]));
  const call = new Map(updateRows.map((r) => [r.family_id, r]));
  const streets = new Map(data.streets.filter((s) => s.area_id === areaId).map((s) => [s.id, s]));
  const buildings = new Map(data.buildings.filter((b) => streets.has(b.street_id)).map((b) => [b.id, b]));
  return data.families
    .filter((f) => !f.moved && buildings.has(f.building_id))
    .map((f) => {
      const b = buildings.get(f.building_id);
      return { f, b, street: streets.get(b.street_id)?.name || '', last: last.get(f.id) || null, by: lastBy.get(f.id), call: call.get(f.id) || null, where: [streets.get(b.street_id)?.name, buildingLabel(b)].filter(Boolean).join(' › ') };
    })
    // oldest update first (never updated = first); families with the same date go in the order of the place: street, building, floor, apartment
    .sort((x, y) => (x.last ? new Date(x.last).getTime() : -Infinity) - (y.last ? new Date(y.last).getTime() : -Infinity) || byPlace(x, y));
}
