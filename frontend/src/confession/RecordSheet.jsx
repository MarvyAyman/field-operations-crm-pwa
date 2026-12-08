import { useState } from 'react';
import { Save } from 'lucide-react';
import BottomSheet from '../components/BottomSheet.jsx';
import { Field, ErrorText } from '../components/ui.jsx';
import { useAuth } from '../auth.jsx';
import { createRow, updateRow } from '../db';
import { inputClass, lookupLabel, newId, today } from '../data.js';
import { KIND } from './confessors.js';

// Record a confession or a communion (or edit one).  person = the row of the page.  event = given when editing.
export default function RecordSheet({ person, priests = [], event, kind = KIND.confession, onClose, onSaved }) {
  const communion = kind === KIND.communion;
  const what = communion ? 'المناولة' : 'الاعتراف';
  const { user, runSync } = useAuth();
  const [date, setDate] = useState(event?.event_on || today());
  const [priestId, setPriestId] = useState(event?.confessor_id || person.priestId || '');
  const [notes, setNotes] = useState(event?.notes || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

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
    <BottomSheet title={event ? `تعديل ${what}` : `تسجيل ${communion ? 'مناولة' : 'اعتراف'}`} onClose={onClose}>
      {(close) => (
        <div className="space-y-4 pb-2">
          <p className="font-bold text-navy text-lg">{person.name}</p>
          <Field label={`تاريخ ${what}`}>
            <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          </Field>
          {!communion && (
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
          <button type="button" disabled={saving} onClick={() => save(close)} className="w-full bg-maroon text-white text-lg font-bold p-3.5 rounded-xl flex items-center justify-center gap-2 disabled:opacity-60">
            <Save className="w-5 h-5" /> حفظ
          </button>
        </div>
      )}
    </BottomSheet>
  );
}
