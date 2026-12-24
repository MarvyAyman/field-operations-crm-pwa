import { useMemo, useState } from 'react';
import { useTables } from '../../data.js';
import { useServerList, todayKey, tally } from '../callApi.js';
import SummaryCards from '../components/SummaryCards.jsx';
import CallTable from '../components/CallTable.jsx';

// سجل التحديثات: the calls of any day
export default function DeskLog() {
  const [date, setDate] = useState(todayKey());
  const { rows, loading, error } = useServerList(date ? `/call-logs/?date=${date}` : null);
  const { data } = useTables(['families']);
  const names = useMemo(() => new Map(data.families.map((f) => [f.id, f.family_name])), [data.families]);

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-3xl font-extrabold text-navy">سجل التحديثات</h1>
        <input type="date" value={date} max={todayKey()} onChange={(e) => setDate(e.target.value)} className="p-3 border rounded-lg bg-white" />
      </header>
      {error && <p className="rounded-xl bg-red-50 text-red-700 p-4 font-bold">تعذّر تحميل السجل. تأكد من الاتصال بالإنترنت.</p>}
      <SummaryCards counts={tally(rows)} />
      <section className="bg-white rounded-2xl shadow-sm overflow-hidden">
        {loading ? <p className="p-6 text-gray-500">جارِ التحميل…</p> : <CallTable rows={rows} familyName={(id) => names.get(id) || '—'} backTo={{ back: '/desk/log', backLabel: 'رجوع لسجل التحديثات' }} />}
      </section>
    </div>
  );
}
