import { useState } from 'react';
import { Save, CheckCircle2 } from 'lucide-react';
import { OUTCOMES, TONE } from '../outcomes.js';
import { saveCall } from '../callApi.js';
import { inputClass } from '../../data.js';
import { ErrorText } from '../../components/ui.jsx';

// "How did the call end?" — the bar that creates the report entry
export default function CallPanel({ familyId, onSaved }) {
  const [outcome, setOutcome] = useState('');
  const [note, setNote] = useState('');
  const [callbackOn, setCallbackOn] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async () => {
    if (!outcome) return setError('اختاري نتيجة الاتصال');
    setError('');
    setSaving(true);
    try {
      await saveCall({ family_id: familyId, outcome, note: note.trim() || null, callback_on: outcome === 'callback' && callbackOn ? callbackOn : null });
      setOutcome(''); setNote(''); setCallbackOn(''); setDone(true);
      onSaved();
    } catch {
      setError('تعذّر حفظ التحديث. تأكدي من الاتصال بالإنترنت وحاولي مرة أخرى.');
    }
    setSaving(false);
  };

  return (
    <section className="bg-white rounded-2xl shadow-sm p-5 space-y-4">
      <h2 className="text-xl font-extrabold text-navy">نتيجة الاتصال</h2>
      <div className="flex gap-3">
        {OUTCOMES.map((o) => (
          <button
            key={o.key}
            type="button"
            aria-pressed={outcome === o.key}
            onClick={() => { setOutcome(o.key); setDone(false); }}
            className={`flex-1 rounded-xl border-2 p-3 font-bold ${outcome === o.key ? TONE[o.tone].on : 'bg-white border-gray-200 text-gray-700'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {outcome === 'callback' && (
        <label className="block">
          <span className="block text-navy font-bold mb-1">موعد الاتصال القادم</span>
          <input type="date" value={callbackOn} onChange={(e) => setCallbackOn(e.target.value)} className={inputClass} />
        </label>
      )}
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="ملاحظة على الاتصال (اختياري)" className={inputClass} />
      <ErrorText>{error}</ErrorText>
      {done && <p role="status" className="flex items-center gap-2 text-green-700 font-bold"><CheckCircle2 className="w-5 h-5" /> تم تسجيل الاتصال في التقرير</p>}
      <button type="button" onClick={submit} disabled={saving} className="bg-maroon text-white font-bold px-6 py-3 rounded-xl flex items-center gap-2 disabled:opacity-60">
        <Save className="w-5 h-5" /> حفظ التحديث
      </button>
    </section>
  );
}
