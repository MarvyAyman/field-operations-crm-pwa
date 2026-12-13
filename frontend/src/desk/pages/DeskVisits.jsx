import { useMemo, useState } from 'react';
import { Phone, CheckCircle2, PhoneOff, PhoneMissed, RefreshCw } from 'lucide-react';
import { Loading } from '../../components/ui.jsx';
import API from '../../api';
import { useServerList, todayKey, timeOf } from '../callApi.js';

const timeLabel = (t) => {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' });
};

const RESULT = {
  informed: { label: 'تم الإبلاغ', cls: 'bg-green-100 text-green-800' },
  busy: { label: 'مشغول — حاولي لاحقًا', cls: 'bg-amber-100 text-amber-800' },
  no_answer: { label: 'لا يوجد رد — حاولي لاحقًا', cls: 'bg-slate-200 text-slate-700' },
};

// «افتقاد الأسر»: the families the priests booked a visit for (default today), to phone and tell them he is coming
export default function DeskVisits() {
  const [date, setDate] = useState(todayKey());
  const list = useServerList(`/desk/visits-today/?date=${date}`);
  const [local, setLocal] = useState({});   // appointment_id -> { outcome, outcome_at } just saved here
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const rows = useMemo(() => (list.rows.rows ?? []).map((r) => ({ ...r, ...(local[r.appointment_id] || {}) })), [list.rows, local]);
  const groups = useMemo(() => {
    const map = new Map();
    for (const r of rows) {
      const key = r.priest_id || r.priest_name;
      if (!map.has(key)) map.set(key, { name: r.priest_name, rows: [] });
      map.get(key).rows.push(r);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  }, [rows]);

  const mark = async (row, outcome) => {
    setError('');
    setBusy(row.appointment_id + outcome);
    try {
      const res = await API.post('/desk/notify/', { appointment_id: row.appointment_id, outcome });
      setLocal((l) => ({ ...l, [row.appointment_id]: { outcome: res.data.outcome, outcome_at: res.data.outcome_at } }));
    } catch {
      setError('تعذّر الحفظ. تأكدي من الاتصال بالإنترنت وحاولي مرة أخرى.');
    }
    setBusy('');
  };

  const informedCount = rows.filter((r) => r.outcome === 'informed').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl lg:text-3xl font-extrabold text-navy">افتقاد الأسر</h1>
        <div className="flex items-center gap-3">
          <input type="date" value={date} onChange={(e) => { setDate(e.target.value || todayKey()); setLocal({}); }} aria-label="اليوم" className="rounded-xl border bg-white px-3 py-2 font-bold text-navy" />
          <button type="button" onClick={() => { setLocal({}); list.reload(); }} className="flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 font-bold text-white"><RefreshCw className="w-4 h-4" /> تحديث</button>
        </div>
      </div>
      <p className="text-gray-600">{date === todayKey() ? 'الأسر التي سيزورها الآباء اليوم' : 'الأسر المحجوزة في هذا اليوم'}. اتصلي بكل أسرة وأبلغيها بموعد الزيارة.</p>

      {list.loading && <Loading />}
      {list.error && <p className="text-maroon font-bold">تعذّر تحميل الزيارات. تأكدي من الاتصال بالإنترنت.</p>}
      {error && <p role="alert" className="text-maroon font-bold">{error}</p>}
      {!list.loading && !list.error && rows.length === 0 && <p className="rounded-2xl bg-white p-8 text-center text-gray-500 shadow-sm">لا توجد زيارات محجوزة في هذا اليوم.</p>}
      {rows.length > 0 && <p className="font-bold text-navy">تم إبلاغ {informedCount} من {rows.length} أسرة</p>}

      {groups.map((g) => (
        <section key={g.name} className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <h2 className="flex items-center justify-between bg-navy px-5 py-3 text-xl font-extrabold text-white">
            <span>{g.name}</span><span className="text-sm font-bold text-white/70">{g.rows.length} أسرة</span>
          </h2>
          <ul>
            {g.rows.map((r) => (
              <li key={r.appointment_id} className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-gray-100 p-4 first:border-t-0">
                <span className="w-20 shrink-0 text-sm font-bold text-maroon">{timeLabel(r.time) || '—'}</span>
                <p className="flex-1 min-w-[8rem] text-lg font-extrabold text-navy">{r.family_name}</p>
                {r.phone
                  ? <a href={`tel:${r.phone}`} className="flex items-center gap-2 rounded-xl border border-gold bg-cream px-4 py-2 font-bold text-maroon" dir="ltr"><Phone className="w-4 h-4" /> {r.phone}</a>
                  : <span className="text-gray-400">لا يوجد رقم</span>}
                {r.outcome && (
                  <span className={`rounded-full px-3 py-1 text-sm font-bold ${RESULT[r.outcome]?.cls}`}>
                    {RESULT[r.outcome]?.label} {r.outcome_at && <span className="font-normal">· {timeOf(r.outcome_at)}</span>}
                  </span>
                )}
                <div className="flex flex-wrap gap-2 w-full lg:w-auto">
                  <button type="button" disabled={Boolean(busy)} onClick={() => mark(r, 'informed')} className="flex items-center gap-1.5 rounded-xl bg-green-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-50"><CheckCircle2 className="w-4 h-4" /> تم الإبلاغ</button>
                  <button type="button" disabled={Boolean(busy)} onClick={() => mark(r, 'busy')} className="flex items-center gap-1.5 rounded-xl border-2 border-amber-400 px-3 py-2 text-sm font-bold text-amber-800 disabled:opacity-50"><PhoneMissed className="w-4 h-4" /> مشغول</button>
                  <button type="button" disabled={Boolean(busy)} onClick={() => mark(r, 'no_answer')} className="flex items-center gap-1.5 rounded-xl border-2 border-slate-300 px-3 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"><PhoneOff className="w-4 h-4" /> لا يوجد رد</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
