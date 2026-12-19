import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Download } from 'lucide-react';
import { ListSkeleton } from '../components/ui.jsx';
import TabHeader, { AddButton } from '../components/TabHeader.jsx';
import { useTables, lookupLabel } from '../data.js';
import {
  PAGE_SIZE, PERIODS, buildConfessors, baseFilter, periodFilter, countRange, priestsOf,
  downloadXlsx, reportName, fmtDate,
} from '../confession/confessors.js';
import Pagination from '../components/Pagination.jsx';
import { usePage } from '../usePage.js';
import ConfessorCard from '../confession/ConfessorCard.jsx';
import RecordSheet from '../confession/RecordSheet.jsx';
import HistorySheet from '../confession/HistorySheet.jsx';
import ExportSheet from '../confession/ExportSheet.jsx';
import EditConfessorSheet from '../confession/EditConfessorSheet.jsx';
import AddConfessorSheet from '../confession/AddConfessorSheet.jsx';
import { useAuth } from '../auth.jsx';
import FilterBar from '../components/FilterBar.jsx';
import { rowMatches, priestOfUser, SCOPES } from '../rowSearch.js';

const TABLES = ['lookup_values', 'areas', 'streets', 'buildings', 'families', 'people', 'person_events'];

// "سجل الاعتراف": the people whose confessor is one of the priests, with follow-up of their confessions
export default function MyChildren() {
  const { data, loading } = useTables(TABLES);
  const { user } = useAuth();
  const [pickedPriest, setPickedPriest] = useState(null);   // null = follow the signed-in priest
  const [q, setQ] = useState('');
  const [scope, setScope] = useState('all');
  const location = useLocation();
  const navigate = useNavigate();
  const back = location.state?.picked;     // a person chosen in the search mode: reopen «إضافة معترف» with them
  const [period, setPeriod] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sheetState, setSheet] = useState(null);   // { type: ..., row? }
  // coming back from the search (a person chosen, or the search cancelled) opens the «add» sheet again, even without a reload
  const sheet = sheetState ?? (back?.mode === 'confession' ? { type: 'add', personId: back.personId } : null);   // { type: 'add' | 'record' | 'history', row? }
  const priests = useMemo(() => priestsOf(data.lookup_values), [data.lookup_values]);
  const all = useMemo(() => buildConfessors(data), [data]);
  const autoPriest = useMemo(() => priestOfUser(priests, user?.name, (p) => lookupLabel(p)), [priests, user?.name]);
  const priestId = pickedPriest ?? autoPriest;   // a priest's own account opens on his children
  const base = useMemo(() => baseFilter(all, { priestId, q: '' }), [all, priestId]);
  const list = useMemo(() => periodFilter(base, { period, from, to }).filter((r) => rowMatches(r, q, scope)), [base, period, from, to, q, scope]);
  const range = countRange({ period, from, to });

  const shownList = list;
  const sig = [priestId, period, from, to, q, scope].join('|');
  const paging = usePage(sig, PAGE_SIZE);
  const totalPages = paging.pages(shownList.length);
  const priestName = (id) => { const l = data.lookup_values.find((x) => x.id === id); return l ? lookupLabel(l) : ''; };

  const yearly = period === 'all' || period === 'stale' || (period === 'range' && !from && !to);   // no date filter = the default last year
  const exportList = (opt) => downloadXlsx(list, range, opt, reportName(priestId ? priestName(priestId) : '', range, yearly), yearly);

  if (loading) {
    return (
      <div className="pb-32">
        <TabHeader title="سجل الاعتراف" subtitle="متابعة تواريخ الاعتراف" />
        <ListSkeleton />
      </div>
    );
  }
  const close = () => { setSheet(null); if (back) navigate('.', { replace: true, state: null }); };

  return (
    <div className="pb-32">
      <TabHeader title="سجل الاعتراف" subtitle="متابعة تواريخ الاعتراف">
        <button type="button" aria-label="تصدير" onClick={() => setSheet({ type: 'export' })} disabled={list.length === 0} className="h-10 w-10 rounded-xl border border-white/30 bg-white/10 flex items-center justify-center disabled:opacity-40">
          <Download className="w-5 h-5 text-white" />
        </button>
        <AddButton label="معترف" onClick={() => setSheet({ type: 'add' })} />
      </TabHeader>

      <div className="p-4 space-y-4">
        {/* the main priests: a priest's own account opens on his children */}
        <select value={priestId} onChange={(e) => setPickedPriest(e.target.value)} aria-label="أب الاعتراف" className={`w-full p-3 border rounded-lg bg-white focus:outline-gold font-bold text-navy`}>
          <option value="">كل الآباء</option>
          {priests.map((p) => <option key={p.id} value={p.id}>{lookupLabel(p)}</option>)}
        </select>

        <FilterBar
          q={q} onQ={setQ} placeholder="ابحث بالاسم أو رقم الموبايل أو العنوان"
          groups={[
            { key: 'scope', title: 'البحث في', options: SCOPES, value: scope, onChange: setScope, initial: 'all' },
            { key: 'period', title: 'الفترة', options: PERIODS, value: period, onChange: setPeriod, initial: 'all' },
          ]}
          range={{ show: period === 'range', from, to, setFrom, setTo }}
        />

        <div className="flex items-center justify-between text-sm text-gray-500">
          <span>{shownList.length} معترف</span>
        </div>
        {<p className="text-xs text-gray-500 -mt-2">«عدد الاعترافات» من {fmtDate(range.from) || '—'} إلى {fmtDate(range.to)}{period === 'all' || period === 'stale' ? ' (آخر سنة)' : ''}</p>}

        {shownList.length === 0 && (
          <div className="text-center text-gray-500 py-10 space-y-3">
            {all.length === 0 ? <p>لا يوجد معترفون بعد. اضغط + لإضافة معترف.</p> : (
              <>
                <p className="font-extrabold text-navy text-lg">مفيش نتايج</p>
                <p className="text-sm">{priestId ? `مفيش حد بالاسم ده جوه أبناء ${priestName(priestId)}` : 'جرّب كلمة تانية'}</p>
                {priestId && q && (
                  <button type="button" onClick={() => setPickedPriest('')} className="inline-flex items-center gap-2 rounded-xl border-2 border-maroon px-5 py-3 font-bold text-maroon bg-white">ابحث في كل الأسماء</button>
                )}
              </>
            )}
          </div>
        )}

          <ul className="space-y-3">
            {paging.slice(list).map((row) => (
              <ConfessorCard key={row.id} row={row} range={range} onRecord={(r) => setSheet({ type: 'record', row: r })} onHistory={(r) => setSheet({ type: 'history', row: r })} onEdit={(r) => setSheet({ type: 'priest', row: r })} />
            ))}
          </ul>

        <Pagination page={paging.page} pages={totalPages} onChange={paging.setPage} />
      </div>

      {sheet?.type === 'export' && <ExportSheet total={list.length} onExport={exportList} onClose={close} />}
      {sheet?.type === 'add' && <AddConfessorSheet data={data} priests={priests} initialPersonId={sheet.personId} onClose={close} />}
      {sheet?.type === 'priest' && <EditConfessorSheet row={sheet.row} data={data} priests={priests} onClose={close} />}
      {sheet?.type === 'record' && <RecordSheet person={sheet.row} priests={priests} canBook onClose={close} />}
      {sheet?.type === 'history' && <HistorySheet person={sheet.row} priestName={priestName} onClose={close} />}
    </div>
  );
}
