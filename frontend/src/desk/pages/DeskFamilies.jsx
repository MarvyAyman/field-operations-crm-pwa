import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ChevronLeft, MapPin } from 'lucide-react';
import { useTables, searchKey, areaLabel, buildingLabel } from '../../data.js';
import { useServerList } from '../callApi.js';
import { Loading } from '../../components/ui.jsx';
import { familyUpdates } from '../updateInfo.js';
import UpdateProgress from '../components/UpdateProgress.jsx';

const SHOWN = 40;

// «تحديث الأسر»: pick an area (cards) to see its families, or search straight for a family
export default function DeskFamilies() {
  const { data, loading } = useTables(['areas', 'streets', 'buildings', 'families', 'people', 'visits']);
  const updates = useServerList('/desk/last-updates/');
  const [q, setQ] = useState('');

  const place = useMemo(() => {
    const areas = new Map(data.areas.map((a) => [a.id, a]));
    const streets = new Map(data.streets.map((s) => [s.id, s]));
    const buildings = new Map(data.buildings.map((b) => [b.id, b]));
    return (family) => {
      const b = buildings.get(family.building_id);
      const s = streets.get(b?.street_id);
      const a = areas.get(s?.area_id);
      return [a && areaLabel(a), s?.name, b && buildingLabel(b)].filter(Boolean).join(' › ');
    };
  }, [data]);

  // per area: how many families, and how many are updated (a call or a visit)
  const areaCards = useMemo(() => {
    const updated = familyUpdates(data.families, updates.rows, data.visits);   // updated by a call or a visit
    const streetArea = new Map(data.streets.map((s) => [s.id, s.area_id]));
    const buildingArea = new Map(data.buildings.map((b) => [b.id, streetArea.get(b.street_id)]));
    const stats = new Map();
    for (const f of data.families) {
      if (f.moved) continue;
      const id = buildingArea.get(f.building_id);
      if (!id) continue;
      const s = stats.get(id) || { total: 0, done: 0 };
      s.total += 1;
      if (updated.has(f.id)) s.done += 1;
      stats.set(id, s);
    }
    return data.areas
      .filter((a) => a.kind !== 'other_church')
      .map((a) => ({ a, ...(stats.get(a.id) || { total: 0, done: 0 }) }))
      .sort((x, y) => areaLabel(x.a).localeCompare(areaLabel(y.a), 'ar', { numeric: true }));
  }, [data, updates.rows]);

  // families that live in one of our own areas (not the ones moved to other churches)
  const ownFamily = useMemo(() => {
    const own = new Set(data.areas.filter((a) => a.kind !== 'other_church').map((a) => a.id));
    const streetOk = new Set(data.streets.filter((s) => own.has(s.area_id)).map((s) => s.id));
    const buildingOk = new Set(data.buildings.filter((b) => streetOk.has(b.street_id)).map((b) => b.id));
    return (f) => buildingOk.has(f.building_id);
  }, [data.areas, data.streets, data.buildings]);

  const index = useMemo(() => {
    const members = new Map();
    for (const p of data.people) members.set(p.family_id, `${members.get(p.family_id) ?? ''} ${p.full_name ?? ''} ${p.extra?.phone ?? ''} ${p.extra?.phone2 ?? ''}`);
    return data.families.filter((f) => !f.moved && ownFamily(f)).map((f) => ({ f, key: searchKey(`${f.family_name} ${f.primary_phone ?? ''} ${members.get(f.id) ?? ''}`) }));
  }, [data, ownFamily]);

  const needle = searchKey(q);
  const results = needle ? index.filter((x) => x.key.includes(needle)).slice(0, SHOWN) : [];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl lg:text-3xl font-extrabold text-navy">تحديث الأسر</h1>
      <label className="flex items-center gap-3 bg-white rounded-2xl shadow-sm p-4">
        <Search className="w-6 h-6 text-gray-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث باسم الأسرة أو أحد أفرادها أو الهاتف" className="flex-1 min-w-0 text-base lg:text-lg outline-none bg-transparent" />
      </label>

      {loading && <Loading />}

      {!needle && !loading && (
        <>
          <p className="text-gray-600">اختر المنطقة. عدد الأسر: {index.length}</p>
          <div className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 gap-3 lg:gap-4">
            {areaCards.map(({ a, total, done }) => (
              <Link key={a.id} to={`/desk/areas/${a.id}`} className="bg-white rounded-2xl shadow-sm p-5 hover:shadow-md border-2 border-transparent hover:border-gold">
                <div className="flex items-center gap-2 text-navy"><MapPin className="w-5 h-5" /><span className="text-xl font-extrabold">{areaLabel(a)}</span></div>
                <p className="mt-3 mb-2 text-gray-700">{total} أسرة</p>
                <UpdateProgress done={done} total={total} />
              </Link>
            ))}
          </div>
        </>
      )}

      {needle && results.length === 0 && <p className="text-gray-500">لا توجد نتائج</p>}
      <ul className="space-y-2">
        {results.map(({ f }) => (
          <li key={f.id}>
            <Link to={`/desk/family/${f.id}`} className="flex items-center gap-4 bg-white rounded-xl shadow-sm p-4 hover:bg-gray-50">
              <div className="flex-1 min-w-0">
                <p className="font-extrabold text-lg text-navy">{f.family_name}</p>
                <p className="text-sm text-gray-600">{place(f) || '—'}</p>
              </div>
              <span className="text-gray-500" dir="ltr">{f.primary_phone}</span>
              <ChevronLeft className="w-5 h-5 text-gray-400" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
