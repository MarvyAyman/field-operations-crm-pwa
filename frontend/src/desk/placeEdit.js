import { createRow } from '../db';
import { newId, searchKey, areaLabel } from '../data.js';

export const NEW = '__new';
const UNKNOWN = 'غير محدد';
const UNKNOWN_NAMES = [UNKNOWN, 'بدون رقم', 'بدون شارع'].map(searchKey);
const isUnknownName = (n) => UNKNOWN_NAMES.includes(searchKey(n));

// where a family lives now, as the editor's starting point
export function placeOf(family, data) {
  const building = data.buildings.find((b) => b.id === family?.building_id);
  const street = data.streets.find((s) => s.id === building?.street_id);
  const area = data.areas.find((a) => a.id === street?.area_id);
  return {
    moved: Boolean(family?.moved || area?.kind === 'other_church'),
    areaId: area?.id || '', streetId: street?.id || '', buildingId: building?.id || '',
    newArea: '', newStreet: '', newHouse: '',
  };
}

// Saves a place chosen in the editor (anything new is created first, top down) and returns the family's new { building_id, moved }.
// Same rules as the mobile "add / edit family" form: a church that the family moved to needs only its name.
// Returns { error } when the choice is incomplete.
export async function savePlace(place, data, church_id) {
  const { moved } = place;
  const isNewArea = place.areaId === NEW;
  if (!place.areaId) return { error: moved ? 'اختر الكنيسة التي انتقلت إليها الأسرة أو اكتب اسمها' : 'اختر المنطقة' };
  if (isNewArea && !place.newArea.trim()) return { error: moved ? 'اكتب اسم الكنيسة' : 'اكتب رقم المنطقة' };
  if (place.buildingId === NEW && !place.newHouse.trim()) return { error: 'اكتب رقم المنزل للمبنى الجديد' };

  const now = new Date().toISOString();
  let aId = place.areaId;
  if (isNewArea) {
    const name = place.newArea.trim();
    const same = data.areas.find((x) => (x.kind === 'other_church') === moved && searchKey(areaLabel(x)) === searchKey(moved ? name : `منطقة ${name}`));
    if (same) aId = same.id;
    else {
      aId = newId();
      await createRow('areas', { id: aId, church_id, kind: moved ? 'other_church' : 'own', ...(moved ? { name } : { area_no: name }), created_at: now, updated_at: now });
    }
  }
  const ensureStreet = async (name) => {
    const same = data.streets.find((x) => x.area_id === aId && (name === UNKNOWN ? isUnknownName(x.name) : searchKey(x.name) === searchKey(name)));
    if (same) return same.id;
    const id = newId();
    await createRow('streets', { id, church_id, area_id: aId, name, created_at: now, updated_at: now });
    return id;
  };
  let sId = place.streetId;
  if (moved) sId = await ensureStreet(UNKNOWN);                     // a church needs no street / building
  else if (sId === NEW) sId = await ensureStreet(place.newStreet.trim() || UNKNOWN);
  else if (!sId) sId = await ensureStreet(UNKNOWN);

  let bId = place.buildingId;
  if (moved || !bId) {
    const same = data.buildings.find((x) => x.street_id === sId && isUnknownName(x.house_no));
    if (same) bId = same.id;
    else {
      bId = newId();
      await createRow('buildings', { id: bId, church_id, street_id: sId, house_no: UNKNOWN, created_at: now, updated_at: now });
    }
  } else if (bId === NEW) {
    const house = place.newHouse.trim();
    const same = data.buildings.find((x) => x.street_id === sId && searchKey(x.house_no) === searchKey(house));
    if (same) bId = same.id;
    else {
      bId = newId();
      await createRow('buildings', { id: bId, church_id, street_id: sId, house_no: house, created_at: now, updated_at: now });
    }
  }
  return { building_id: bId, moved };
}
