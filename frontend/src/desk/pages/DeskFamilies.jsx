import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ChevronLeft } from 'lucide-react';
import { useTables, searchKey, areaLabel, buildingLabel } from '../../data.js';

const SHOWN = 40;

// Find the family to call: by name, phone or member name
export default function DeskFamilies() {
  const { data, loading } = useTables(['areas', 'streets', 'buildings', 'families', 'people']);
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

  const index = useMemo(() => {
    const members = new Map();
    for (const p of data.people) members.set(p.family_id, `${members.get(p.family_id) ?? ''} ${p.full_name ?? ''} ${p.extra?.phone ?? ''} ${p.extra?.phone2 ?? ''}`);
    return data.families.filter((f) => !f.moved).map((f) => ({ f, key: searchKey(`${f.family_name} ${f.primary_phone ?? ''} ${members.get(f.id) ?? ''}`) }));
  }, [data]);

  const needle = searchKey(q);
  const results = needle ? index.filter((x) => x.key.includes(needle)).slice(0, SHOWN) : [];

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold text-navy">الأسر</h1>
      <label className="flex items-center gap-3 bg-white rounded-2xl shadow-sm p-4">
        <Search className="w-6 h-6 text-gray-400" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحثي باسم الأسرة أو أحد أفرادها أو رقم الهاتف" className="flex-1 text-lg outline-none bg-transparent" />
      </label>
      {loading && <p className="text-gray-500">جارِ تحميل البيانات…</p>}
      {!loading && !needle && <p className="text-gray-500">اكتبي للبحث. عدد الأسر: {index.length}</p>}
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
