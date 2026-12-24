import { useMemo } from 'react';
import { CalendarDays } from 'lucide-react';
import { useTables } from '../../data.js';
import { useServerList, todayKey, tally } from '../callApi.js';
import SummaryCards from '../components/SummaryCards.jsx';
import CallTable from '../components/CallTable.jsx';

// The daily report: what this person did today (the most important page of the call center)
export default function DeskToday() {
  const date = todayKey();
  const { rows, loading, error } = useServerList(`/call-logs/?date=${date}`);
  const { data } = useTables(['families']);
  const names = useMemo(() => new Map(data.families.map((f) => [f.id, f.family_name])), [data.families]);
  const counts = useMemo(() => tally(rows), [rows]);

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-3xl font-extrabold text-navy">ملخص اليوم</h1>
        <span className="flex items-center gap-2 text-gray-600"><CalendarDays className="w-5 h-5" />{new Date().toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
      </header>

      {error && <p className="rounded-xl bg-red-50 text-red-700 p-4 font-bold">تعذّر تحميل التقرير. تأكد من الاتصال بالإنترنت.</p>}

      <SummaryCards counts={counts} />
      <p className="text-gray-600">إجمالي الاتصالات اليوم: <b className="text-navy">{counts.total}</b> — عدد الأسر التي تم التواصل معها: <b className="text-navy">{counts.families}</b>. يصل هذا الملخص للمسؤول تلقائيًا.</p>

      <section className="bg-white rounded-2xl shadow-sm overflow-hidden">
        <h2 className="p-4 text-xl font-extrabold text-navy">اتصالات اليوم</h2>
        {loading ? <p className="p-6 text-gray-500">جارِ التحميل…</p> : <CallTable rows={rows} familyName={(id) => names.get(id) || '—'} backTo={{ back: '/desk', backLabel: 'رجوع لملخص اليوم' }} />}
      </section>
    </div>
  );
}
