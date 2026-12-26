import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronRight, ChevronLeft, Search } from 'lucide-react';
import { useTables, searchKey, areaLabel, buildingLabel } from '../../data.js';
import { familyUpdates } from '../updateInfo.js';
import { Loading, NotFound } from '../../components/ui.jsx';
import { useServerList } from '../callApi.js';
import { OUTCOMES, TONE, outcomeOf } from '../outcomes.js';

const NONE = 'none';
const DONE = 'done';
const TODO = 'todo';   // never phoned
const day = (iso) => new Date(iso).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });

// One area: its families with the date each was last updated, the OLDEST first (never updated = first of all)
export default function DeskArea() {
  const { areaId } = useParams();
  const { data, loading } = useTables(['areas', 'streets', 'buildings', 'families', 'visits']);
  const updates = useServerList('/desk/last-updates/');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('');   // '' = all | 'none' | an outcome key

  const area = data.areas.find((a) => a.id === areaId);

  const rows = useMemo(() => {
    const upd = familyUpdates(data.families, updates.rows, data.visits);
    const last = new Map([...upd].map(([id, u]) => [id, u.last]));
    const lastBy = new Map([...upd].map(([id, u]) => [id, u.by]));
    const call = new Map(updates.rows.map((r) => [r.family_id, r]));
    const streets = new Map(data.streets.filter((s) => s.area_id === areaId).map((s) => [s.id, s]));
    const buildings = new Map(data.buildings.filter((b) => streets.has(b.street_id)).map((b) => [b.id, b]));
    return data.families
      .filter((f) => !f.moved && buildings.has(f.building_id))
      .map((f) => {
        const b = buildings.get(f.building_id);
        return { f, last: last.get(f.id) || null, by: lastBy.get(f.id), call: call.get(f.id) || null, where: [streets.get(b.street_id)?.name, buildingLabel(b)].filter(Boolean).join(' › ') };
      })
      .sort((x, y) => (x.last ? 1 : 0) - (y.last ? 1 : 0) || String(x.last).localeCompare(String(y.last)) || x.f.family_name.localeCompare(y.f.family_name, 'ar'));
  }, [data, updates.rows, areaId]);

  if (loading) return <Loading />;
  if (!area || area.kind === 'other_church') return <NotFound back="/desk/families" />;

  const needle = searchKey(q);
  const resultOf = (r) => r.call?.last_outcome || NONE;
  const counts = rows.reduce((m, r) => ({ ...m, [resultOf(r)]: (m[resultOf(r)] || 0) + 1 }), {});
  const shown = rows
    .filter((r) => !filter || (filter === DONE ? Boolean(r.last) : filter === TODO ? !r.last : resultOf(r) === filter))
    .filter((r) => !needle || searchKey(`${r.f.family_name} ${r.where} ${r.f.primary_phone ?? ''}`).includes(needle));
  const queue = shown.map((r) => r.f.id);   // «حفظ وجلب الأسرة التالية» follows this order
  const doneCount = rows.filter((r) => r.last).length;
  // 'done' / 'todo' = updated (by a call or a visit) or not yet; the rest filter by the result of the last call («تم التحديث» is covered by 'done')
  const chips = [
    { key: '', label: 'الكل', n: rows.length }, { key: DONE, label: 'تم التحديث', n: doneCount }, { key: TODO, label: 'لم يُحدَّث بعد', n: rows.length - doneCount },
    { key: NONE, label: 'لم يُتصل بها', n: counts[NONE] || 0 },
    ...OUTCOMES.filter((o) => o.key !== 'updated').map((o) => ({ key: o.key, label: o.label, n: counts[o.key] || 0 })),
  ];

  return (
    <div className="space-y-6">
      <Link to="/desk/families" className="inline-flex items-center gap-1 text-maroon font-bold"><ChevronRight className="w-5 h-5" /> رجوع للمناطق</Link>
      <h1 className="text-2xl lg:text-3xl font-extrabold text-navy">{areaLabel(area)} <span className="text-lg font-bold text-gray-500">({rows.length - doneCount === 0 ? `كلها محدّثة · ${rows.length} أسرة` : `متبقي ${rows.length - doneCount} من ${rows.length} أسرة`})</span></h1>
      <label className="flex items-center gap-3 bg-white rounded-2xl shadow-sm p-4">
        <Search className="w-6 h-6 text-gray-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث في أسر هذه المنطقة" className="flex-1 text-lg outline-none bg-transparent" />
      </label>
      {updates.error && <p className="text-amber-700 font-bold">تعذّر تحميل تواريخ آخر تحديث. تأكد من الاتصال بالإنترنت.</p>}
      <div role="group" aria-label="تصفية الأسر" className="flex flex-wrap gap-2">
        {chips.map((c) => (
          <button key={c.key || 'all'} type="button" aria-pressed={filter === c.key} onClick={() => setFilter(c.key)}
            className={`rounded-full border-2 px-4 py-1.5 text-sm font-bold ${filter === c.key ? 'border-navy bg-navy text-white' : 'border-gray-200 bg-white text-gray-700'}`}>
            {c.label} <span className="opacity-70">({c.n})</span>
          </button>
        ))}
      </div>
      <p className="text-sm text-gray-500">مرتبة من الأقدم تحديثًا إلى الأحدث</p>
      <ul className="space-y-2">
        {shown.map(({ f, last, by, call, where }) => {
          const res = outcomeOf(call?.last_outcome);
          return (
          <li key={f.id}>
            <Link to={`/desk/family/${f.id}`} state={{ back: `/desk/areas/${areaId}`, backLabel: 'رجوع للمنطقة', queue }} className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-white rounded-xl shadow-sm p-4 hover:bg-gray-50">
              <div className="flex-1 min-w-[10rem]">
                <p className="font-extrabold text-lg text-navy">{f.family_name}</p>
                <p className="text-sm text-gray-600">{where || '—'}</p>
              </div>
              <span className="text-gray-500" dir="ltr">{f.primary_phone}</span>
              <div className="flex shrink-0 flex-col items-end gap-1 sm:w-56">
                <span className={`w-full whitespace-nowrap rounded-full px-3 py-1 text-center text-sm font-bold ${last ? 'bg-green-100 text-green-800' : 'bg-rose-100 text-rose-800'}`}>{last ? `آخر تحديث: ${day(last)}${by === 'visit' ? ' (زيارة)' : ''}` : 'لم تُحدَّث بعد'}</span>
                {res ? (
                  <span className={`w-full whitespace-nowrap rounded-full px-3 py-0.5 text-center text-xs font-bold ${TONE[res.tone].chip}`}>
                    {res.label}{call?.last_outcome === 'callback' && call.callback_on ? ` · ${day(call.callback_on)}` : ''}
                  </span>
                ) : <span className="w-full text-center text-xs text-gray-400">لم يُتصل بها</span>}
              </div>
              <ChevronLeft className="w-5 h-5 text-gray-400" />
            </Link>
          </li>
          );
        })}
        {shown.length === 0 && <p className="text-gray-500">لا توجد أسر</p>}
      </ul>
    </div>
  );
}
