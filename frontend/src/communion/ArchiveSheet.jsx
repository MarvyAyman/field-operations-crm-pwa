import { useState } from 'react';
import { Archive, AlertTriangle } from 'lucide-react';
import BottomSheet from '../components/BottomSheet.jsx';
import { ErrorText } from '../components/ui.jsx';
import { useAuth } from '../auth.jsx';
import { updateRow } from '../db';
import { today, LOOKUP } from '../data.js';
import { REASONS } from './members.js';

// Why is this person leaving the list?  (opens after a swipe)
export default function ArchiveSheet({ row, lookups, onClose }) {
  const { runSync } = useAuth();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const deceasedStatus = lookups.find((l) => LOOKUP.personStatus.test(l.list_key || '') && l.label === 'متنيح');

  const save = async (close) => {
    if (!reason) return setError('اختر سبب الأرشفة');
    setSaving(true);
    try {
      await updateRow('communion_members', row.memberId, { status: 'archived', archive_reason: reason, archived_on: today() });
      if (reason === 'deceased' && deceasedStatus && row.person.status_id !== deceasedStatus.id) {
        await updateRow('people', row.id, { status_id: deceasedStatus.id });   // also in the person's basic data
      }
      runSync();
      close();
    } catch (err) {
      console.error(err);
      setError('تعذّر الحفظ. حاول مرة أخرى.');
      setSaving(false);
    }
  };

  return (
    <BottomSheet title="أرشفة من القائمة" onClose={onClose}>
      {(close) => (
        <div className="space-y-4 pb-2">
          <p className="text-lg font-bold text-navy">{row.name}</p>
          <p className="text-sm text-gray-500">ما سبب الأرشفة؟ ستجده في «المؤرشفون» ويمكن استرجاعه.</p>
          <div className="space-y-2" role="radiogroup" aria-label="سبب الأرشفة">
            {REASONS.map((r) => (
              <button
                key={r.key} type="button" role="radio" aria-checked={reason === r.key} onClick={() => { setReason(r.key); setError(''); }}
                className={`w-full rounded-xl border-2 p-3.5 text-right ${reason === r.key ? 'border-maroon bg-maroon/5' : 'border-gray-200 bg-white'}`}
              >
                <span className="block font-extrabold text-navy">{r.label}</span>
                <span className="block text-sm text-gray-500">{r.hint}</span>
              </button>
            ))}
          </div>
          {reason === 'deceased' && (
            <div className="flex gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <p>سيتم أيضًا تسجيل <b>{row.name}</b> «متنيّح» في بياناته الأساسية، فيختفي من قوائم الاعتراف والافتقاد. تأكد قبل المتابعة.</p>
            </div>
          )}
          <ErrorText>{error}</ErrorText>
          <button type="button" disabled={saving} onClick={() => save(close)} className="w-full bg-navy text-white text-lg font-bold p-3.5 rounded-xl flex items-center justify-center gap-2 disabled:opacity-60">
            <Archive className="w-5 h-5 text-gold" /> {reason === 'deceased' ? 'تأكيد التنيّح والأرشفة' : 'أرشفة'}
          </button>
        </div>
      )}
    </BottomSheet>
  );
}
