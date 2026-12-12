import { useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import BottomSheet from '../components/BottomSheet.jsx';
import { Field, ErrorText } from '../components/ui.jsx';
import { useAuth } from '../auth.jsx';
import { createRow, updateRow } from '../db';
import { openPickSearch } from '../pickSession.js';
import { inputClass, newId } from '../data.js';

// "إضافة متناول": pick a person who is already in a family
export default function AddCommunionSheet({ data, initialPersonId, onClose }) {
  const { user, runSync } = useAuth();
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [picked] = useState(() => data.people.find((p) => p.id === initialPersonId && !p.deleted_at) || null);
  const listed = useMemo(() => new Map(data.communion_members.filter((m) => !m.deleted_at).map((m) => [m.person_id, m])), [data.communion_members]);

  const run = async (job, close) => {
    setError('');
    setSaving(true);
    try { await job(); runSync(); close(); } catch (err) { console.error(err); setError('تعذّر الحفظ. حاول مرة أخرى.'); setSaving(false); }
  };

  const member = (personId) => {
    const now = new Date().toISOString();
    return { id: newId(), church_id: user?.church_id ?? null, person_id: personId, note: note.trim() || null, status: 'active', created_at: now, updated_at: now };
  };

  const saveExisting = (close) => {
    if (!picked) return setError('اختر الفرد أولًا');
    const already = listed.get(picked.id);
    if (already?.status === 'active') return setError('هذا الفرد موجود بالفعل في القائمة');
    if (already) return run(() => updateRow('communion_members', already.id, { status: 'active', archive_reason: null, archived_on: null, note: note.trim() || already.note || null }), close);
    return run(() => createRow('communion_members', member(picked.id)), close);
  };

  const noteField = (
    <Field label="ملاحظة (اختياري)">
      <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} placeholder="مثال: يفضل الاتصال مساءً" />
    </Field>
  );

  return (
    <BottomSheet title="إضافة متناول" onClose={onClose}>
      {(close) => (
        <div className="space-y-4 pb-2">
          <>
              <button
                type="button"
                onClick={() => { openPickSearch({ mode: 'communion', intent: 'add', purpose: 'sheet', returnTo: '/communion' }); close(); }}
                className="flex w-full items-center gap-2 rounded-lg border bg-white px-3 text-right"
              >
                <Search className="w-5 h-5 text-gray-400" />
                <span className="flex-1 p-3 text-gray-500">{picked ? 'تغيير الشخص' : 'ابحث باسم الفرد أو الأسرة'}</span>
              </button>
              {picked && <p className="flex items-center gap-2 bg-green-50 text-green-800 rounded-lg p-3 font-bold"><Check className="w-5 h-5" /> {picked.full_name}</p>}
              {noteField}
              <ErrorText>{error}</ErrorText>
              <button type="button" disabled={saving} onClick={() => saveExisting(close)} className="w-full bg-maroon text-white text-lg font-bold p-3.5 rounded-xl disabled:opacity-60">إضافة للمتناولين</button>
          </>
        </div>
      )}
    </BottomSheet>
  );
}
