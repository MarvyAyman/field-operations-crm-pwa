import { useState } from 'react';
import { Save, CheckCircle2, SkipForward } from 'lucide-react';
import { OUTCOMES, TONE, suggestOutcome } from '../outcomes.js';
import { todayKey } from '../callApi.js';
import { saveCall } from '../callApi.js';
import { inputClass } from '../../data.js';
import { ErrorText } from '../../components/ui.jsx';

// "How did the call end?" — the bar that creates the report entry
export default function CallPanel({ people = [], familyId, onSaved, onClose, onNext, nextName }) {
  const [picked, setPicked] = useState('');    // chosen by hand: wins over the suggestion
  const [done, setDone] = useState(false);
  const suggestion = done ? '' : suggestOutcome(people, todayKey());   // nothing suggested right after saving
  const outcome = picked || suggestion;
  const auto = !picked && Boolean(suggestion);
  const setOutcome = setPicked;
  const [note, setNote] = useState('');
  const [callbackOn, setCallbackOn] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // after = 'close' -> back to the list | 'next' -> open the next family of the list
  const submit = async (after) => {
    if (!outcome) return setError('اختر نتيجة الاتصال');
    setError('');
    setSaving(true);
    try {
      await saveCall({ family_id: familyId, outcome, note: note.trim() || null, callback_on: outcome === 'callback' && callbackOn ? callbackOn : null });
      setPicked(''); setNote(''); setCallbackOn(''); setDone(true);
      onSaved();
      if (after === 'next' && onNext) onNext(); else if (after === 'close' && onClose) onClose();
    } catch {
      setError('تعذّر حفظ التحديث. تأكد من الاتصال بالإنترنت وحاول مرة أخرى.');
    }
    setSaving(false);
  };

  // straight to the next family, nothing is saved; if a result is chosen but not saved yet, ask first
  const skipToNext = () => {
    if (outcome && !window.confirm('نتيجة الاتصال لم تُحفظ بعد. تجاهلها والانتقال للأسرة التالية؟')) return;
    onNext();
  };

  return (
    <section className="bg-white rounded-2xl shadow-sm p-5 space-y-4">
      <h2 className="text-xl font-extrabold text-navy">نتيجة الاتصال</h2>
      {auto && <p className="text-sm text-gray-600">تم اختيار النتيجة تلقائيًا من حالات الأرقام. يمكنك تغييرها.</p>}
      <div className="flex flex-wrap gap-3">
        {OUTCOMES.map((o) => (
          <button
            key={o.key}
            type="button"
            aria-pressed={outcome === o.key}
            onClick={() => { setOutcome(o.key); setDone(false); }}
            className={`min-w-[8rem] flex-1 rounded-xl border-2 p-3 font-bold ${outcome === o.key ? TONE[o.tone].on : 'bg-white border-gray-200 text-gray-700'}`}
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
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => submit('close')} disabled={saving} className="bg-maroon text-white font-bold px-6 py-3 rounded-xl flex items-center gap-2 disabled:opacity-60">
          <Save className="w-5 h-5" /> حفظ وإغلاق
        </button>
        {onNext && (
          <button type="button" onClick={skipToNext} disabled={saving} title={nextName ? `التالية: ${nextName}` : undefined} className="bg-navy text-white font-bold px-6 py-3 rounded-xl flex items-center gap-2 disabled:opacity-60">
            <SkipForward className="w-5 h-5" /> جلب الأسرة التالية
          </button>
        )}
        {onNext && (
          <button type="button" onClick={() => submit('next')} disabled={saving} title={nextName ? `التالية: ${nextName}` : undefined} className="bg-navy text-white font-bold px-6 py-3 rounded-xl flex items-center gap-2 disabled:opacity-60">
            <Save className="w-5 h-5" /> حفظ وجلب الأسرة التالية
          </button>
        )}
      </div>
    </section>
  );
}
