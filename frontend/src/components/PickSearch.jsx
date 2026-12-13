import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, X, Plus, Check, Users } from 'lucide-react';
import { useTables, searchKey } from '../data.js';
import { useAuth } from '../auth.jsx';
import { lockScroll } from '../scrollLock.js';
import { INDEX_TABLES, cachedIndex, runSearch, tokensOf } from '../searchIndex.js';
import { cachedPersonIndex, findPeople } from '../agenda/appointments.js';
import { buildCommunion } from '../communion/members.js';
import { buildConfessors, fmtDate } from '../confession/confessors.js';
import { cancelPick, endPick, finishPick, finishPickFamily, MODE_LABEL } from '../pickSession.js';

const TABLES = [...new Set([...INDEX_TABLES, 'communion_members', 'person_events'])];
const ADD_FILTERS = [['all', 'الكل'], ['families', 'الأسر'], ['people', 'الأفراد'], ['streets', 'الشوارع'], ['buildings', 'المباني'], ['areas', 'المناطق'], ['notes', 'الملاحظات'], ['phones', 'التليفونات']];
const FIND_FILTERS = [['all', 'الكل'], ['people', 'الأفراد'], ['phones', 'التليفونات']];
const PLACE_FILTERS = ['streets', 'buildings', 'areas'];

// The global search in a mode (see pickSession.js)
export default function PickSearch({ pick, onClose }) {
  const { data, loading } = useTables(TABLES);
  const { user: me } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const deferred = useDeferredValue(query);
  const inputRef = useRef(null);
  const communion = pick.mode === 'communion';
  const visit = pick.mode === 'visit';              // choosing the family of a visit appointment
  const choose = pick.purpose === 'agenda';         // from the agenda form: a plain search, the result is chosen (no «+» / add wording)
  const add = pick.intent === 'add';
  const tokens = useMemo(() => tokensOf(deferred), [deferred]);
  const ready = !loading && searchKey(deferred).length >= 2;

  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { cancelPick(navigate); onClose(); } };
    window.addEventListener('keydown', onKey);
    const unlock = lockScroll();
    return () => { window.removeEventListener('keydown', onKey); unlock(); };
  }, [onClose, navigate]);

  // add: any person, best matches first; their families (to open the family page in the same mode). The chips narrow it
  // exactly like the global search: all / families / people / streets / buildings / areas / notes / phones
  const placeFilter = PLACE_FILTERS.includes(filter);
  const wantPeople = add && (filter === 'all' || filter === 'people');
  const people = useMemo(() => (ready && wantPeople ? findPeople(cachedPersonIndex(data), tokens, 30, pick.mode) : []), [ready, wantPeople, data, tokens, pick.mode]);
  const searched = useMemo(() => (ready && add ? runSearch(cachedIndex(data), deferred, { filter }) : null), [ready, add, data, deferred, filter]);
  // streets / buildings / areas: the families that live in the places found
  const inPlaces = useMemo(() => {
    if (!searched || !placeFilter) return [];
    const ids = { areas: new Set(searched.areas.map((x) => x.id)), streets: new Set(searched.streets.map((x) => x.id)), buildings: new Set(searched.buildings.map((x) => x.id)) };
    const bs = new Map(data.buildings.filter((b) => !b.deleted_at).map((b) => [b.id, b]));
    const ss = new Map(data.streets.map((x) => [x.id, x]));
    const inside = (f) => {
      const b = bs.get(f.building_id);
      const st = ss.get(b?.street_id);
      return Boolean(b) && (ids.buildings.has(b.id) || ids.streets.has(b.street_id) || ids.areas.has(st?.area_id));
    };
    const idx = cachedIndex(data);
    const byId = new Map(idx.families.map((x) => [x.id, x]));
    return data.families.filter((f) => !f.deleted_at && inside(f)).slice(0, 40).map((f) => ({ id: f.id, name: f.family_name, address: byId.get(f.id)?.address || '', snippets: [] }));
  }, [searched, placeFilter, data]);
  const families = placeFilter ? inPlaces : filter === 'people' ? [] : [...(searched?.families || []), ...(filter === 'all' ? searched?.similar || [] : [])].slice(0, 40);
  // find: only people already in the list, with when they were last recorded
  const found = useMemo(() => {
    if (!ready || add) return [];
    const rows = communion ? buildCommunion(data) : buildConfessors(data);
    const key = (r) => (filter === 'people' ? searchKey(r.name) : filter === 'phones' ? String(r.phone || '').replace(/\D/g, '') : r.key);
    const toks = filter === 'phones' ? [deferred.replace(/\D/g, '')].filter(Boolean) : tokens;
    return rows.filter((r) => toks.length > 0 && toks.every((t) => key(r).includes(t))).slice(0, 40);
  }, [ready, add, communion, data, tokens, filter, deferred]);

  // who recorded the last one: communion «سجلها أبونا فلان»; confession: the priest it was with
  const by = (r, e) => {
    if (!communion) return r.priestName ? `عند ${r.priestName}` : '';
    const who = e?.created_by_name || (e && (e._pending || e.created_by === me?.id) ? me?.name : '');
    return who ? `سجلها ${who}` : '';
  };

  const cancel = () => { cancelPick(navigate); onClose(); };
  const listed = (r) => (communion ? r.state === 'active' : r.conf);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-gray-50" role="dialog" aria-modal="true" aria-label="بحث">
      <header className="rounded-b-2xl bg-navy p-4 text-white shadow-md">
        <div className="mx-auto flex max-w-2xl items-center gap-2">
          <div className="relative flex-1">
            <input
              ref={inputRef} type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" enterKeyHint="search"
              placeholder={add ? 'ابحث باسم الفرد أو الأسرة أو العنوان' : `ابحث في ${MODE_LABEL[pick.mode]}`}
              className="w-full rounded-xl bg-white p-3 pr-10 text-navy focus:outline-none"
            />
            <Search className="absolute right-3 top-3 h-5 w-5 text-gray-400" />
          </div>
          <button type="button" onClick={cancel} className="rounded-full bg-white/10 p-3" aria-label="إغلاق البحث"><X className="h-5 w-5" /></button>
        </div>
        <div role="group" aria-label="نوع البحث" className="mx-auto mt-3 flex max-w-2xl gap-2 overflow-x-auto whitespace-nowrap [scrollbar-width:none]">
          {(add ? ADD_FILTERS : FIND_FILTERS).map(([id, label]) => (
            <button
              key={id} type="button" aria-pressed={filter === id} onMouseDown={(e) => e.preventDefault()}
              onClick={() => { setFilter(id); inputRef.current?.focus(); }}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${filter === id ? 'bg-gold text-navy' : 'bg-white/10 text-white/90 active:bg-white/25'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="mx-auto mt-3 flex max-w-2xl items-center gap-2 rounded-xl bg-gold px-3 py-2 text-sm font-bold text-navy">
          <Users className="h-4 w-4 shrink-0" />
          {visit ? 'اختر الأسرة المراد زيارتها: اضغط على الأسرة، أو على أحد أفرادها' : choose ? 'ابحث ثم اضغط على الشخص لاختياره، أو افتح أسرته لتختار منها' : add ? `وضع الإضافة إلى ${MODE_LABEL[pick.mode]}: اضغط + بجانب الشخص، أو افتح الأسرة لتختار منها` : `البحث في ${MODE_LABEL[pick.mode]} فقط`}
        </p>
      </header>
      <div className="flex-1 overflow-y-auto p-4">
        <div className="mx-auto max-w-2xl space-y-5">
          {loading && <p className="text-center text-gray-500">جاري التحميل...</p>}
          {!loading && !ready && <p className="mt-8 text-center text-gray-500">اكتب حرفين على الأقل. يمكن كتابة أكثر من كلمة بأي ترتيب.</p>}
          {ready && add && people.length === 0 && families.length === 0 && <p className="mt-8 text-center text-gray-500">لا توجد نتائج</p>}
          {ready && !add && found.length === 0 && <p className="mt-8 text-center text-gray-500">لا توجد نتائج</p>}

          {people.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-bold text-gray-500">الأفراد</h2>
              <ul className="space-y-2">
                {people.map((r) => {
                  const blocked = (pick.purpose === 'sheet' && !visit && listed(r)) || (visit && !r.p.family_id);
                  const select = () => { onClose(); if (visit) finishPickFamily(navigate, r.p.family_id); else finishPick(navigate, r.p.id); };
                  return (
                    <li key={r.p.id} className="flex items-center gap-2 rounded-xl bg-white p-3 shadow-sm">
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold text-navy">{r.p.full_name}</span>
                        <span className="block text-sm text-gray-500">{r.address || (r.p.family_id ? 'بدون عنوان' : 'بدون أسرة')}</span>
                        {!visit && listed(r) && <span className="text-xs font-bold text-green-700">{communion ? 'في قائمة المتناولين' : 'في سجل الاعتراف'}</span>}
                        {!visit && communion && r.state === 'archived' && <span className="text-xs font-bold text-amber-700">مؤرشف</span>}
                      </span>
                      {!visit && !choose && r.p.family_id && (
                        <Link to={`/family/${r.p.family_id}`} onClick={onClose} className="shrink-0 rounded-lg border border-navy/20 px-3 py-2 text-xs font-bold text-navy">الأسرة</Link>
                      )}
                      <button
                        type="button" disabled={blocked} aria-label={`${choose || visit ? 'اختيار' : 'إضافة'} ${r.p.full_name}`}
                        onClick={select}
                        className={choose || visit
                          ? 'shrink-0 rounded-xl bg-maroon px-4 py-2.5 text-sm font-bold text-white disabled:bg-gray-200 disabled:text-gray-400'
                          : 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-maroon text-white disabled:bg-gray-200 disabled:text-gray-400'}
                      >
                        {choose || visit ? 'اختيار' : blocked ? <Check className="h-5 w-5" /> : <Plus className="h-5 w-5 text-gold" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {families.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-bold text-gray-500">{visit ? 'الأسر' : 'الأسر — افتحها لتختار منها'}</h2>
              <ul className="space-y-2">
                {families.map((f) => (
                  <li key={f.id}>
                    <Link
                      to={`/family/${f.id}`}
                      onClick={(e) => { onClose(); if (visit) { e.preventDefault(); finishPickFamily(navigate, f.id); } }}
                      className="block rounded-xl bg-white p-3 shadow-sm"
                    >
                      <span className="block text-lg font-bold text-navy">{f.name}</span>
                      {f.address && <span className="block text-sm text-gray-500">{f.address}</span>}
                      {f.snippets?.map((sg, k) => <span key={k} className="mt-1 block text-sm text-gray-700">{sg.label && <span className="font-bold text-maroon">{sg.label}: </span>}{sg.text}</span>)}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {found.length > 0 && (
            <ul className="space-y-2">
              {found.map((r) => {
                const e = r.events?.[0];
                return (
                  <li key={r.id}>
                    <Link to={r.person?.family_id ? `/family/${r.person.family_id}` : '#'} onClick={() => { endPick(); onClose(); }} className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm">
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold text-navy">{r.name}</span>
                        {(r.where || r.address?.street) && <span className="block text-sm text-gray-500">{r.where || [r.address.street, r.address.house && `مبنى ${r.address.house}`].filter(Boolean).join(' · ')}</span>}
                      </span>
                      <span className="shrink-0 text-left">
                        <span className="block text-xs text-gray-500">{communion ? 'آخر مناولة' : 'آخر اعتراف'}</span>
                        <span className={`block font-bold ${r.last ? 'text-navy' : 'text-sm text-gray-400'}`}>{r.last ? fmtDate(r.last) : 'لا يوجد'}</span>
                        {r.last && by(r, e) && <span className="block text-xs text-gray-500">{by(r, e)}</span>}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
