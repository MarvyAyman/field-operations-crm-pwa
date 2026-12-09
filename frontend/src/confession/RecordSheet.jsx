import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, CheckCircle2, Save } from 'lucide-react';
import BottomSheet from '../components/BottomSheet.jsx';
import { Field, ErrorText } from '../components/ui.jsx';
import { useAuth } from '../auth.jsx';
import { createRow, updateRow } from '../db';
import { inputClass, lookupLabel, newId, today } from '../data.js';
import { nextHalfHour } from '../agenda/appointments.js';
import { KIND } from './confessors.js';

// Record a confession or a communion (or edit one).  person = the row of the page.  event = given when editing.
// canBook = the two list pages: the sheet then offers «تسجيل الآن» or «حجز موعد» (the booking goes to «مواعيدي»)
export default function RecordSheet({ person, priests = [], event, kind = KIND.confession, canBook = false, onClose, onSaved }) {
  const communion = kind === KIND.communion;
  const what = communion ? 'المناولة' : 'الاعتراف';
  const { user, runSync } = useAuth();
  const [date, setDate] = useState(event?.event_on || today());
  const [priestId, setPriestId] = useState(event?.confessor_id || person.priestId || '');
  const [notes, setNotes] = useState(event?.notes || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState('now');       // 'now' | 'book'
  const [time, setTime] = useState(nextHalfHour);
  const [booked, setBooked] = useState('');       // the day of the booking just made
  const booking = canBook && !event && mode === 'book';

  const book = async () => {
    if (!date) return setError('اختر تاريخ الموعد');
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const p = person.person || {};
      await createRow('appointments', {
        id: newId(), church_id: user?.church_id ?? null, kind, starts_on: date, starts_time: time || null, note: notes.trim() || null,
        family_id: p.family_id || null, person_id: person.id, title: person.name, place: null, status: 'planned', created_at: now, updated_at: now,
      });
      runSync();
      setBooked(date);
    } catch (err) {
      console.error(err);
      setError('تعذّر الحفظ. حاول مرة أخرى.');
    }
    setSaving(false);
  };

  const save = async (close) => {
    if (!date) return setError(`اختر تاريخ ${what}`);
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const fields = { event_on: date, confessor_id: communion ? null : priestId || null, notes: notes.trim() || null };
      if (event) await updateRow('person_events', event.id, fields);
      else await createRow('person_events', { id: newId(), church_id: user?.church_id ?? null, person_id: person.id, kind, ...fields, created_at: now, updated_at: now });
      if (onSaved) await onSaved();
      runSync();
      close();
    } catch (err) {
      console.error(err);
      setError('تعذّر الحفظ. حاول مرة أخرى.');
      setSaving(false);
    }
  };

  return (
    <BottomSheet title={event ? `تعديل ${what}` : canBook ? `${communion ? 'مناولة' : 'اعتراف'}: تسجيل أو حجز` : `تسجيل ${communion ? 'مناولة' : 'اعتراف'}`} onClose={onClose}>
      {(close) => (
        booked ? (
          <div className="space-y-4 pb-2 text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-gold" />
            <p className="text-lg font-bold text-navy">تم حجز موعد {what} لـ {person.name}</p>
            <p className="text-sm text-gray-500">يظهر في «مواعيدي»{' '}ويُسجَّل تلقائيًا عند حلول موعده.</p>
            <Link to="/follow-up" state={{ day: booked }} onClick={close} className="block w-full rounded-xl bg-maroon p-4 font-bold text-white">عرض في مواعيدي</Link>
            <button type="button" onClick={close} className="w-full rounded-xl bg-gray-100 p-4 font-bold text-navy">تمام</button>
          </div>
        ) : (
        <div className="space-y-4 pb-2">
          <p className="font-bold text-navy text-lg">{person.name}</p>
          {canBook && !event && (
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-gray-200/60 p-1" role="group" aria-label="نوع العملية">
              {[['now', 'تسجيل الآن', Save], ['book', 'حجز موعد', CalendarPlus]].map(([k, label, Icon]) => (
                <button
                  key={k} type="button" aria-pressed={mode === k}
                  onClick={() => { setMode(k); setError(''); setDate(k === 'book' ? today() : date > today() ? today() : date); }}
                  className={`flex items-center justify-center gap-2 rounded-xl py-3 font-bold ${mode === k ? 'bg-white text-maroon shadow-sm' : 'text-gray-600'}`}
                >
                  <Icon className="h-5 w-5" />{label}
                </button>
              ))}
            </div>
          )}
          <Field label={booking ? 'تاريخ الموعد' : `تاريخ ${what}`}>
            <input type="date" value={date} min={booking ? today() : undefined} max={booking ? undefined : today()} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          </Field>
          {booking && (
            <Field label="الوقت">
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputClass} />
            </Field>
          )}
          {!communion && !booking && (
            <Field label="اعترف عند">
              <select value={priestId} onChange={(e) => setPriestId(e.target.value)} className={inputClass}>
                <option value="">—</option>
                {priests.map((p) => <option key={p.id} value={p.id}>{lookupLabel(p)}</option>)}
              </select>
            </Field>
          )}
          <Field label="ملاحظة (اختياري)">
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
          </Field>
          <ErrorText>{error}</ErrorText>
          <button type="button" disabled={saving} onClick={() => (booking ? book() : save(close))} className="w-full bg-maroon text-white text-lg font-bold p-3.5 rounded-xl flex items-center justify-center gap-2 disabled:opacity-60">
            {booking ? <CalendarPlus className="w-5 h-5" /> : <Save className="w-5 h-5" />} {booking ? 'حجز الموعد' : 'حفظ'}
          </button>
        </div>
        )
      )}
    </BottomSheet>
  );
}
