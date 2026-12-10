import { useEffect, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { useTables } from '../data.js';
import { runAutoRecord } from '../agenda/autoRecord.js';

// Invisible helper: records the communions / confessions whose appointment time has come, then tells me once.
export default function AutoRecorder() {
  const { user, runSync } = useAuth();
  const { data } = useTables(['appointments']);   // re-check when the appointments arrive from the sync
  const appointments = data.appointments;
  const lastRun = useRef(0);
  const list = useRef(appointments);
  const [msg, setMsg] = useState('');
  const churchId = user?.church_id;

  useEffect(() => {
    if (!user) return undefined;
    list.current = appointments;
    let alive = true;
    const check = async () => {
      if (document.visibilityState === 'hidden') return;
      // the effect also re-runs whenever the appointments change (every save, every sync): look at the rows already in
      // memory first, and only touch IndexedDB when something is really due; and at most once every 30 seconds
      const now = new Date();
      const due = list.current.some((a) => !a.deleted_at && a.status === 'planned' && a.starts_on && a.kind !== 'visit'
        && new Date(`${a.starts_on}T${(a.starts_time || '23:59').slice(0, 5)}:00`) <= now);
      if (!due || Date.now() - lastRun.current < 30000) return;
      lastRun.current = Date.now();
      try {
        const r = await runAutoRecord(churchId);
        const parts = [];
        if (r.communion) parts.push(`${r.communion.toLocaleString('ar-EG')} مناولة`);
        if (r.confession) parts.push(`${r.confession.toLocaleString('ar-EG')} اعتراف`);
        if (r.meeting) parts.push(`${r.meeting.toLocaleString('ar-EG')} اجتماع`);
        if (parts.length && alive) { setMsg(`تم تسجيل ${parts.join(' و')} تلقائيًا حسب مواعيدك`); runSync(); }
      } catch (err) { console.error(err); }
    };
    check();
    const timer = setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    return () => { alive = false; clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, [user, churchId, runSync, appointments]);

  useEffect(() => {
    if (!msg) return undefined;
    const t = setTimeout(() => setMsg(''), 7000);
    return () => clearTimeout(t);
  }, [msg]);

  if (!msg) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-3 z-[90] mx-auto flex w-[calc(100%-2rem)] max-w-md items-center gap-2 rounded-xl border-2 border-gold bg-white p-3 text-sm font-bold text-navy shadow-lg">
      <CheckCircle2 className="h-5 w-5 shrink-0 text-gold" />{msg}
    </div>
  );
}
