import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Download, Plus, Search } from 'lucide-react';
import { PageHeader, ListSkeleton } from '../components/ui.jsx';
import { useTables, inputClass, lookupLabel } from '../data.js';
import {
  PAGE_SIZE, PERIODS, buildConfessors, baseFilter, periodFilter, countRange, statsOf, priestsOf,
  downloadXlsx, reportName, fmtDate,
} from '../confession/confessors.js';
import Pagination from '../components/Pagination.jsx';
import { usePage } from '../usePage.js';
import ConfessorCard from '../confession/ConfessorCard.jsx';
import RecordSheet from '../confession/RecordSheet.jsx';
import HistorySheet from '../confession/HistorySheet.jsx';
import ExportSheet from '../confession/ExportSheet.jsx';
import AddConfessorSheet from '../confession/AddConfessorSheet.jsx';
import { openPickSearch } from '../pickSession.js';

const TABLES = ['lookup_values', 'areas', 'streets', 'buildings', 'families', 'people', 'person_events'];
const CHIP = 'px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap border';

// "سجل الاعتراف": the people whose confessor is one of the priests, with follow-up of their confessions
export default function MyChildren() {
  const { data, loading } = useTables(TABLES);
  const [priestId, setPriestId] = useState('');
  const location = useLocation();
  const navigate = useNavigate();
  const back = location.state?.picked;     // a person chosen in the search mode: reopen «إضافة معترف» with them
  const [period, setPeriod] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sheet, setSheet] = useState(() => (back?.mode === 'confession' ? { type: 'add', personId: back.personId } : null));   // { type: 'add' | 'record' | 'history', row? }
  useEffect(() => { if (back) navigate('.', { replace: true, state: null }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const priests = useMemo(() => priestsOf(data.lookup_values), [data.lookup_values]);
  const all = useMemo(() => buildConfessors(data), [data]);
  const base = useMemo(() => baseFilter(all, { priestId, q: '' }), [all, priestId]);
  const stats = useMemo(() => statsOf(base), [base]);
  const list = useMemo(() => periodFilter(base, { period, from, to }), [base, period, from, to]);
  const range = countRange({ period, from, to });

  const shownList = list;
  const sig = [priestId, period, from, to].join('|');
  const paging = usePage(sig, PAGE_SIZE);
  const totalPages = paging.pages(shownList.length);
  const priestName = (id) => { const l = data.lookup_values.find((x) => x.id === id); return l ? lookupLabel(l) : ''; };

  const yearly = period === 'all' || period === 'stale' || (period === 'range' && !from && !to);   // no date filter = the default last year
  const exportList = (opt) => downloadXlsx(list, range, opt, reportName(priestId ? priestName(priestId) : '', range, yearly), yearly);

  if (loading) {
    return (
      <div className="pb-32">
        <PageHeader title="سجل الاعتراف" subtitle="متابعة تواريخ الاعتراف" />
        <ListSkeleton />
      </div>
    );
  }
  const close = () => setSheet(null);

  return (
    <div className="pb-32">
      <PageHeader
        title="سجل الاعتراف"
        subtitle="متابعة تواريخ الاعتراف"
        action={(
          <button type="button" aria-label="إضافة معترف" onClick={() => setSheet({ type: 'add' })} className="h-10 w-10 rounded-xl border border-gold bg-maroon flex items-center justify-center">
            <Plus className="w-6 h-6 text-gold" />
          </button>
        )}
      />

      <div className="p-4 space-y-4">
        {/* the main priests */}
        <select value={priestId} onChange={(e) => setPriestId(e.target.value)} aria-label="أب الاعتراف" className={`${inputClass} font-bold text-navy`}>
          <option value="">كل الآباء</option>
          {priests.map((p) => <option key={p.id} value={p.id}>{lookupLabel(p)}</option>)}
        </select>

        <div className="grid grid-cols-3 gap-2">
          {[
            ['لم يعترفوا منذ شهرين+', stats.stale, 'stale'],
            ['اعترفوا هذا الشهر', stats.thisMonth, 'month'],
            ['إجمالي الأبناء', stats.total, 'all'],
          ].map(([label, value, key]) => (
            <button key={key} type="button" onClick={() => { setPeriod(key); }} className={`rounded-2xl bg-white border p-3 text-right ${period === key ? 'border-maroon' : 'border-gold/30'}`}>
              <span className="block text-xs text-gray-500 leading-tight min-h-[2rem]">{label}</span>
              <span className="block text-3xl font-extrabold text-maroon">{value}</span>
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2 bg-white border rounded-xl px-3">
          <Search className="w-5 h-5 text-gray-400" />
          <input readOnly onClick={() => openPickSearch({ mode: 'confession', intent: 'find', returnTo: '/my-children' })} placeholder="ابحث بالاسم أو رقم الموبايل" className="flex-1 p-3 outline-none bg-transparent cursor-pointer" />
        </label>

        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist">
          {PERIODS.map((p) => (
            <button key={p.key} type="button" onClick={() => setPeriod(p.key)} className={`${CHIP} ${period === p.key ? 'bg-navy text-white border-navy' : 'bg-white text-navy border-gray-300'}`}>{p.label}</button>
          ))}
        </div>
        {period === 'range' && (
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className="block text-sm font-bold text-navy mb-1">من</span><input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={inputClass} /></label>
            <label className="block"><span className="block text-sm font-bold text-navy mb-1">إلى</span><input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={inputClass} /></label>
          </div>
        )}

        <div className="flex items-center justify-between text-sm text-gray-500">
          <span>{shownList.length} معترف</span>
          {(
            <button type="button" onClick={() => setSheet({ type: 'export' })} disabled={list.length === 0} className="flex items-center gap-1.5 rounded-xl border border-gold px-3 py-2 font-bold text-navy bg-white disabled:opacity-40">
              <Download className="w-4 h-4" /> تصدير
            </button>
          )}
        </div>
        {<p className="text-xs text-gray-500 -mt-2">«عدد الاعترافات» من {fmtDate(range.from) || '—'} إلى {fmtDate(range.to)}{period === 'all' || period === 'stale' ? ' (آخر سنة)' : ''}</p>}

        {shownList.length === 0 && <p className="text-center text-gray-500 py-10">{all.length === 0 ? 'لا يوجد معترفون بعد. اضغط + لإضافة معترف.' : 'لا توجد نتائج'}</p>}

          <ul className="space-y-3">
            {paging.slice(list).map((row) => (
              <ConfessorCard key={row.id} row={row} range={range} onRecord={(r) => setSheet({ type: 'record', row: r })} onHistory={(r) => setSheet({ type: 'history', row: r })} />
            ))}
          </ul>

        <Pagination page={paging.page} pages={totalPages} onChange={paging.setPage} />
      </div>

      {sheet?.type === 'export' && <ExportSheet total={list.length} onExport={exportList} onClose={close} />}
      {sheet?.type === 'add' && <AddConfessorSheet data={data} priests={priests} initialPersonId={sheet.personId} onClose={close} />}
      {sheet?.type === 'record' && <RecordSheet person={sheet.row} priests={priests} canBook onClose={close} />}
      {sheet?.type === 'history' && <HistorySheet person={sheet.row} priestName={priestName} onClose={close} />}
    </div>
  );
}
