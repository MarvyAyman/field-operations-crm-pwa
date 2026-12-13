import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Archive } from 'lucide-react';
import { ListSkeleton } from '../components/ui.jsx';
import { useAuth } from '../auth.jsx';
import { useTables } from '../data.js';
import { KIND } from '../confession/confessors.js';
import { PAGE_SIZE, PERIODS, buildCommunion, filterRows, num } from '../communion/members.js';
import Pagination from '../components/Pagination.jsx';
import { usePage } from '../usePage.js';
import CommunionCard from '../communion/CommunionCard.jsx';
import ArchiveSheet from '../communion/ArchiveSheet.jsx';
import HistorySheet from '../communion/HistorySheet.jsx';
import AddCommunionSheet from '../communion/AddCommunionSheet.jsx';
import RecordSheet from '../confession/RecordSheet.jsx';
import { updateRow } from '../db';
import TabHeader, { AddButton } from '../components/TabHeader.jsx';
import FilterBar from '../components/FilterBar.jsx';
import { rowMatches, SCOPES } from '../rowSearch.js';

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
  const [q, setQ] = useState('');
  const [scope, setScope] = useState('all');
  const [sheetState, setSheet] = useState(null);   // { type: ..., row? }
  // coming back from the search (a person chosen, or the search cancelled) opens the «add» sheet again, even without a reload
  const sheet = sheetState ?? (back?.mode === 'communion' ? { type: 'add', personId: back.personId } : null);   // { type: 'add' | 'record' | 'history' | 'archive', row? }
  const all = useMemo(() => buildCommunion(data), [data]);
  const active = useMemo(() => all.filter((r) => !r.archived), [all]);
  const archived = useMemo(() => all.filter((r) => r.archived), [all]);
  const list = useMemo(() => filterRows(showArchived ? archived : active, { q: '', period: showArchived ? 'all' : period, from, to }).filter((r) => rowMatches(r, q, scope)), [showArchived, archived, active, period, from, to, q, scope]);

  const sig = [showArchived, period, from, to, q, scope].join('|');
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
        <TabHeader title="المتناولون" subtitle="سجل المتابعة والمناولة" />
        <ListSkeleton />
      </div>
    );
  }
  const close = () => { setSheet(null); if (back) navigate('.', { replace: true, state: null }); };
  const open = (type) => (row) => setSheet({ type, row });

  return (
    <div className="pb-32">
      <TabHeader title="المتناولون" subtitle="سجل المتابعة والمناولة">
        <AddButton label="متناول" onClick={() => setSheet({ type: 'add' })} />
      </TabHeader>

      <div className="p-4 space-y-4">
        <FilterBar
          q={q} onQ={setQ} placeholder="ابحث في المتناولين بالاسم أو الأسرة أو المنطقة"
          groups={[
            { key: 'scope', title: 'البحث في', options: SCOPES, value: scope, onChange: setScope, initial: 'all' },
            ...(showArchived ? [] : [{ key: 'period', title: 'الفترة', options: PERIODS, value: period, onChange: setPeriod, initial: 'all' }]),
          ]}
          range={{ show: !showArchived && period === 'range', from, to, setFrom, setTo }}
        />

        <div className="flex items-center justify-between text-sm text-gray-500">
          <span>{list.length} {showArchived ? 'مؤرشف' : 'متناول'}</span>
        </div>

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
