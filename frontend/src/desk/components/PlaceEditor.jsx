import { useMemo } from 'react';
import SearchSelect from '../../components/SearchSelect.jsx';
import { areaLabel, buildingLabel } from '../../data.js';
import { NEW } from '../placeEdit.js';

const byLabel = (a, b) => String(a.label).localeCompare(String(b.label), 'ar', { numeric: true });

// Area / street / building (or the church the family moved to) as search lists. place = see placeEdit.placeOf
export default function PlaceEditor({ place, setPlace, data }) {
  const { moved, areaId, streetId, buildingId } = place;
  const patch = (p) => setPlace({ ...place, ...p });

  const areaOptions = useMemo(
    () => data.areas.filter((a) => !a.deleted_at && (moved ? a.kind === 'other_church' : a.kind !== 'other_church')).map((a) => ({ value: a.id, label: areaLabel(a) })).sort(byLabel),
    [data.areas, moved],
  );
  const streetOptions = useMemo(() => data.streets.filter((s) => s.area_id === areaId && !s.deleted_at).map((s) => ({ value: s.id, label: s.name || '' })).sort(byLabel), [data.streets, areaId]);
  const buildingOptions = useMemo(() => data.buildings.filter((b) => b.street_id === streetId && !b.deleted_at).map((b) => ({ value: b.id, label: buildingLabel(b) })).sort(byLabel), [data.buildings, streetId]);

  const field = (label, node) => <div><span className="mb-1 block text-sm text-gray-500">{label}</span>{node}</div>;

  return (
    <div className="space-y-4">
      <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-gold/40 bg-white p-3">
        <input
          type="checkbox" checked={moved} className="h-6 w-6 accent-maroon"
          onChange={(e) => setPlace({ moved: e.target.checked, areaId: '', streetId: '', buildingId: '', newArea: '', newStreet: '', newHouse: '' })}
        />
        <span className="font-bold text-navy">انتقلوا لكنيسة أخرى</span>
      </label>
      <div className={`grid gap-4 ${moved ? 'sm:grid-cols-1' : 'sm:grid-cols-3'}`}>
        {field(moved ? 'اسم الكنيسة' : 'المنطقة', (
          <SearchSelect
            options={areaOptions} value={areaId} valueLabel={areaId === NEW ? (moved ? place.newArea : `منطقة ${place.newArea}`) : ''}
            onChange={(v) => patch({ areaId: v, streetId: '', buildingId: '', newArea: '', newStreet: '', newHouse: '' })}
            onCreate={(t) => patch({ areaId: NEW, newArea: t, streetId: '', buildingId: '', newStreet: '', newHouse: '' })}
            createLabel={moved ? 'ككنيسة جديدة' : 'كمنطقة جديدة'} allowClear={false}
            placeholder={moved ? '— ابحث عن الكنيسة أو اكتب اسمها —' : '— اختر المنطقة —'}
          />
        ))}
        {!moved && field('الشارع', (
          <SearchSelect
            options={streetOptions} value={streetId} valueLabel={streetId === NEW ? place.newStreet : ''} disabled={!areaId || areaId === NEW}
            onChange={(v) => patch({ streetId: v, buildingId: '', newStreet: '', newHouse: '' })}
            onCreate={areaId ? (t) => patch({ streetId: NEW, newStreet: t, buildingId: '', newHouse: '' }) : undefined} createLabel="كشارع جديد"
            placeholder={areaId ? '— ابحث عن الشارع أو اكتب اسمه —' : '— اختر المنطقة أولاً —'}
          />
        ))}
        {!moved && field('المبنى', (
          <SearchSelect
            options={buildingOptions} value={buildingId} valueLabel={buildingId === NEW ? `مبنى ${place.newHouse}` : ''} disabled={!streetId}
            onChange={(v) => patch({ buildingId: v, newHouse: '' })}
            onCreate={streetId ? (t) => patch({ buildingId: NEW, newHouse: t }) : undefined} createLabel="كمبنى جديد"
            placeholder={streetId ? '— ابحث عن المبنى أو اكتب رقمه —' : '— اختر الشارع أولاً —'}
          />
        ))}
      </div>
    </div>
  );
}
