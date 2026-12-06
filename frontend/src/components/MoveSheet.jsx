import { useMemo, useState } from 'react';
import { useAuth } from '../auth.jsx';
import { createRow, updateRow } from '../db';
import { useTables, newId, searchKey, areaLabel, buildingLabel } from '../data.js';
import SearchSelect from './SearchSelect.jsx';
import BottomSheet from './BottomSheet.jsx';
import { arNum } from '../useSelection.js';

const NEW = '__new';
const UNKNOWN = 'غير محدد';
const UNKNOWN_NAMES = [UNKNOWN, 'بدون رقم', 'بدون شارع'].map(searchKey);
const byLabel = (a, b) => String(a.label).localeCompare(String(b.label), 'ar', { numeric: true });

// Move many at once.  kind 'buildings' -> to another street (their families go with them)
//                     kind 'families'  -> to another building
// onDone(message) is called after the changes are saved on the device (the sync runs by itself).
export default function MoveSheet({ kind, ids, from, onClose, onDone }) {
  const { user, runSync } = useAuth();
  const { data } = useTables(['areas', 'streets', 'buildings', 'families']);
  const isBuildings = kind === 'buildings';

  // start from where they are now: the usual move is "same street, other building" / "same area, other street"
  const fromStreet = data.streets.find((s) => s.id === from?.streetId);
  const [areaId, setAreaId] = useState(fromStreet?.area_id || '');
  const [streetId, setStreetId] = useState(isBuildings ? '' : from?.streetId || '');
  const [newStreet, setNewStreet] = useState('');
  const [buildingId, setBuildingId] = useState('');
  const [newHouse, setNewHouse] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const areaOptions = useMemo(
    () => data.areas.filter((a) => a.kind !== 'other_church').map((a) => ({ value: a.id, label: areaLabel(a) })).sort(byLabel),
    [data.areas],
  );
  const streetOptions = useMemo(
    () => data.streets.filter((s) => s.area_id === areaId).map((s) => ({ value: s.id, label: s.name || '' })).sort(byLabel),
    [data.streets, areaId],
  );
  const buildingOptions = useMemo(
    () => data.buildings.filter((b) => b.street_id === streetId).map((b) => ({ value: b.id, label: buildingLabel(b) })).sort(byLabel),
    [data.buildings, streetId],
  );
  const streetName = (id) => data.streets.find((s) => s.id === id)?.name || '';

  const chooseArea = (v) => { setAreaId(v); setStreetId(''); setNewStreet(''); setBuildingId(''); setNewHouse(''); setError(''); };
  const chooseStreet = (v) => { setStreetId(v); setNewStreet(''); setBuildingId(''); setNewHouse(''); setError(''); };

  const save = async () => {
    setError('');
    if (!areaId) return setError('اختر المنطقة');
    if (!isBuildings && !streetId) return setError('اختر الشارع');
    if (!isBuildings && !buildingId) return setError('اختر المبنى أو اكتب رقم مبنى جديد');
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const church_id = user?.church_id ?? null;
      // the place, top down: anything new is created first, so the outbox sends it before the rows that point to it
      let sId = streetId;
      if (streetId === NEW || (isBuildings && !streetId)) {
        const name = streetId === NEW ? newStreet.trim() : UNKNOWN;
        const same = data.streets.find((s) => s.area_id === areaId && (name === UNKNOWN ? UNKNOWN_NAMES.includes(searchKey(s.name)) : searchKey(s.name) === searchKey(name)));
        if (same) sId = same.id;
        else {
          sId = newId();
          await createRow('streets', { id: sId, church_id, area_id: areaId, name, created_at: now, updated_at: now });
        }
      }

      if (isBuildings) {
        const moving = data.buildings.filter((b) => ids.includes(b.id) && b.street_id !== sId);
        for (const b of moving) {
          await updateRow('buildings', b.id, { street_id: sId });
          // the families follow: the target is one of our own areas, so they are no longer "moved to another church"
          for (const f of data.families.filter((x) => x.building_id === b.id && !x.deleted_at && x.moved)) {
            await updateRow('families', f.id, { moved: false });
          }
        }
        runSync();
        onDone(`تم نقل ${arNum(moving.length)} مبنى إلى ${streetName(sId) || newStreet.trim() || UNKNOWN}`);
      } else {
        let bId = buildingId;
        if (buildingId === NEW) {
          const house = newHouse.trim();
          const same = data.buildings.find((b) => b.street_id === sId && searchKey(b.house_no) === searchKey(house));
          if (same) bId = same.id;
          else {
            bId = newId();
            await createRow('buildings', { id: bId, church_id, street_id: sId, house_no: house, created_at: now, updated_at: now });
          }
        }
        const moving = data.families.filter((f) => ids.includes(f.id) && (f.building_id !== bId || f.moved));
        for (const f of moving) await updateRow('families', f.id, { building_id: bId, moved: false });
        const b = data.buildings.find((x) => x.id === bId);
        runSync();
        onDone(`تم نقل ${arNum(moving.length)} أسرة إلى ${b ? buildingLabel(b) : `مبنى ${newHouse.trim()}`}`);
      }
      onClose();
    } catch (err) {
      console.error(err);
      setError('تعذر النقل، حاول مرة أخرى');
      setSaving(false);
    }
  };

  const noun = isBuildings ? `${arNum(ids.length)} مبنى` : `${arNum(ids.length)} أسرة`;

  return (
    <BottomSheet title={`نقل ${noun}`} onClose={onClose}>
      {() => (
        <div className="space-y-3 pb-48">
          <div>
            <span className="mb-1 block font-bold text-navy">المنطقة</span>
            <SearchSelect options={areaOptions} value={areaId} onChange={chooseArea} placeholder="— اختر المنطقة —" allowClear={false} />
          </div>
          <div>
            <span className="mb-1 block font-bold text-navy">الشارع</span>
            <SearchSelect
              options={streetOptions}
              value={streetId}
              onChange={chooseStreet}
              onCreate={isBuildings || areaId ? (t) => { setStreetId(NEW); setNewStreet(t); setBuildingId(''); } : undefined}
              createLabel="كشارع جديد"
              valueLabel={newStreet}
              disabled={!areaId}
              placeholder={areaId ? (isBuildings ? '— اختياري: ابحث عن الشارع أو اكتب اسمه —' : '— ابحث عن الشارع أو اكتب اسمه —') : '— اختر المنطقة أولاً —'}
            />
          </div>
          {!isBuildings && (
            <div>
              <span className="mb-1 block font-bold text-navy">المبنى</span>
              <SearchSelect
                options={buildingOptions}
                value={buildingId}
                onChange={(v) => { setBuildingId(v); setNewHouse(''); }}
                onCreate={streetId ? (t) => { setBuildingId(NEW); setNewHouse(t); } : undefined}
                createLabel="كمبنى جديد"
                valueLabel={newHouse ? `مبنى ${newHouse}` : ''}
                disabled={!streetId}
                placeholder={streetId ? '— ابحث عن المبنى أو اكتب رقمه —' : '— اختر الشارع أولاً —'}
              />
            </div>
          )}
          {isBuildings && <p className="text-sm text-gray-500">الأسر الموجودة في هذه المباني تنتقل معها.</p>}
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm font-bold text-red-700">{error}</p>}
          <button type="button" disabled={saving} onClick={save} className="w-full rounded-xl bg-maroon p-4 font-bold text-white disabled:opacity-60">
            {saving ? 'جارٍ النقل…' : `نقل ${noun}`}
          </button>
        </div>
      )}
    </BottomSheet>
  );
}
