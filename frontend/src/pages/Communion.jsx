import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Archive, CalendarDays, Plus, Search } from 'lucide-react';
import { ListSkeleton } from '../components/ui.jsx';
import { useAuth } from '../auth.jsx';
import { useTables, inputClass } from '../data.js';
import { KIND } from '../confession/confessors.js';
import { PAGE_SIZE, PERIODS, buildCommunion, filterRows, statsOf, personsLabel, num } from '../communion/members.js';
import Pagination from '../components/Pagination.jsx';
import { usePage } from '../usePage.js';
import CommunionCard from '../communion/CommunionCard.jsx';
import ArchiveSheet from '../communion/ArchiveSheet.jsx';
import HistorySheet from '../communion/HistorySheet.jsx';
import AddCommunionSheet from '../communion/AddCommunionSheet.jsx';
import RecordSheet from '../confession/RecordSheet.jsx';
import { updateRow } from '../db';
import { openPickSearch } from '../pickSession.js';

const TABLES = ['lookup_values', 'areas', 'streets', 'buildings', 'families', 'people', 'person_events', 'communion_members'];
const CHIP = 'flex items-center gap-1.5 px-4 py-2.5 rounded-full text-sm font-bold whitespace-nowrap border';

// "المتناولون": people who take communion at home, and when they last did
export default function Communion() {
  const { user, runSync } = useAuth();
  const { data, loading } = useTables(TABLES);
  const location = useLocation();
  const navigate = useNavigate();
  const back = location.state?.picked;     // a person chosen in the search mode: reopen «إضافة متناول» with them
  const [period, setPeriod] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [sheet, setSheet] = useState(() => (back?.mode === 'communion' ? { type: 'add', personId: back.personId } : null));   // { type: 'add' | 'record' | 'history' | 'archive', row? }
  useEffect(() => { if (back) navigate('.', { replace: true, state: null }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const all = useMemo(() => buildCommunion(data), [data]);
  const active = useMemo(() => all.filter((r) => !r.archived), [all]);
  const archived = useMemo(() => all.filter((r) => r.archived), [all]);
  const stats = useMemo(() => statsOf(active), [active]);
  const list = useMemo(() => filterRows(showArchived ? archived : active, { q: '', period: showArchived ? 'all' : period, from, to }), [showArchived, archived, active, period, from, to]);

  const sig = [showArchived, period, from, to].join('|');
  const paging = usePage(sig, PAGE_SIZE);
  const me = { id: user?.id, name: user?.name };
  const restore = async (row) => {
    if (row.reason === 'deceased' && !window.confirm('هذا الفرد مسجّل متنيّحًا. هل تريد استرجاعه للقائمة؟')) return;
    await updateRow('communion_members', row.memberId, { status: 'active', archive_reason: null, archived_on: null });
    runSync();
  };

  if (loading) {
    return (
      <div className="pb-32">
        <header className="bg-navy text-white px-5 pt-6 pb-5 rounded-b-3xl border-b-4 border-gold shadow-md">
          <h1 className="text-3xl font-extrabold">المتناولون</h1>
          <p className="text-sm text-white/80 mt-1">سجل المتابعة والمناولة</p>
        </header>
        <ListSkeleton />
      </div>
    );
  }
  const close = () => setSheet(null);
  const open = (type) => (row) => setSheet({ type, row });

  return (
    <div className="pb-32">
      <header className="bg-navy text-white px-5 pt-6 pb-5 rounded-b-3xl border-b-4 border-gold shadow-md flex items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">المتناولون</h1>
          <p className="text-sm text-white/80 mt-1">سجل المتابعة والمناولة</p>
        </div>
        <button type="button" onClick={() => setSheet({ type: 'add' })} className="flex items-center gap-2 rounded-xl border border-gold bg-maroon px-4 py-3 font-bold">
          <Plus className="w-5 h-5 text-gold" /> إضافة متناول
        </button>
      </header>

      <div className="p-4 space-y-4">
        <h2 className="text-lg font-extrabold text-navy flex items-baseline justify-between">ملخص التناول <span className="text-xs font-normal text-gray-500">عدد الأشخاص</span></h2>
        <div className="grid grid-cols-3 gap-2">
          {[['تناولوا هذا الشهر', stats.thisMonth], ['آخر شهرين', stats.lastTwoMonths], ['الإجمالي', stats.total]].map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-white border border-gold/30 p-3">
              <p className="text-xs text-gray-500 min-h-[1.25rem]">{label}</p>
              <p className="mt-1 flex items-baseline gap-1.5"><span className="text-3xl font-extrabold text-maroon">{num(value)}</span><span className="text-xs text-gray-600">{personsLabel(value)}</span></p>
            </div>
          ))}
        </div>

        <label className="flex items-center gap-2 bg-white border rounded-2xl px-4">
          <Search className="w-5 h-5 text-gray-400" />
          <input readOnly onClick={() => openPickSearch({ mode: 'communion', intent: 'find', returnTo: '/communion' })} placeholder="ابحث في المتناولين بالاسم أو الأسرة أو المنطقة" className="flex-1 p-3.5 outline-none bg-transparent text-sm cursor-pointer" />
        </label>

        {!showArchived && (
          <>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {PERIODS.map((p) => (
                <button key={p.key} type="button" onClick={() => setPeriod(p.key)} className={`${CHIP} ${period === p.key ? 'bg-navy text-white border-navy' : 'bg-white text-navy border-gray-300'}`}>
                  {p.key === 'range' && <CalendarDays className="w-4 h-4" />}{p.label}
                </button>
              ))}
            </div>
            {period === 'range' && (
              <div className="grid grid-cols-2 gap-3">
                <label className="block"><span className="block text-sm font-bold text-navy mb-1">من</span><input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={inputClass} /></label>
                <label className="block"><span className="block text-sm font-bold text-navy mb-1">إلى</span><input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={inputClass} /></label>
              </div>
            )}
          </>
        )}

        <div className="flex items-center justify-between pt-1">
          <h2 className="text-xl font-extrabold text-navy">{showArchived ? 'المؤرشفون' : 'قائمة المتناولين'}</h2>
          <button type="button" onClick={() => setShowArchived((v) => !v)} className={`${CHIP} ${showArchived ? 'bg-navy text-white border-navy' : 'bg-gold/20 text-maroon border-transparent'}`}>
            <Archive className="w-4 h-4" /> {showArchived ? 'القائمة' : `المؤرشفون (${num(archived.length)})`}
          </button>
        </div>

        {list.length === 0 && (
          <p className="text-center text-gray-500 py-10">
            {all.length === 0 ? 'القائمة فارغة. اضغط «إضافة متناول» للبدء.' : 'لا توجد نتائج'}
          </p>
        )}
        <ul className="space-y-3">
          {paging.slice(list).map((row) => (
            <CommunionCard key={row.memberId} row={row} me={me} onRecord={open('record')} onHistory={open('history')} onArchive={open('archive')} onRestore={restore} />
          ))}
        </ul>
        <Pagination page={paging.page} pages={paging.pages(list.length)} onChange={paging.setPage} />
      </div>

      {sheet?.type === 'add' && <AddCommunionSheet data={data} initialPersonId={sheet.personId} onClose={close} />}
      {sheet?.type === 'record' && <RecordSheet person={sheet.row} kind={KIND.communion} canBook onClose={close} />}
      {sheet?.type === 'history' && <HistorySheet row={all.find((r) => r.memberId === sheet.row.memberId) || sheet.row} onArchive={open('archive')} onClose={close} />}
      {sheet?.type === 'archive' && <ArchiveSheet row={sheet.row} lookups={data.lookup_values} onClose={close} />}
    </div>
  );
}
