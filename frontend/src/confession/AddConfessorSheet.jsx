import { useState } from 'react';
import { Check, Search } from 'lucide-react';
import BottomSheet from '../components/BottomSheet.jsx';
import PersonFields from '../components/PersonFields.jsx';
import { Field, ErrorText } from '../components/ui.jsx';
import { useAuth } from '../auth.jsx';
import { createRow, updateRow } from '../db';
import { openPickSearch } from '../pickSession.js';
import { inputClass, lookupLabel, newId, personFieldsFromForm, personFormDefault, OTHER } from '../data.js';

const TAB = 'px-4 py-2 rounded-full text-sm font-bold border';

// "إضافة معترف": pick a person who is already in a family, or make a new person without a family
export default function AddConfessorSheet({ data, priests, initialPersonId, onClose }) {
  const { user, runSync } = useAuth();
  const [mode, setMode] = useState('existing');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // --- existing person
  const [picked] = useState(() => data.people.find((p) => p.id === initialPersonId && !p.deleted_at) || null);
  const [priestId, setPriestId] = useState(() => data.people.find((p) => p.id === initialPersonId)?.confessor_id || '');

  // --- new person
  const [edits, setEdits] = useState({});
  const get = (key) => (key in edits ? edits[key] : personFormDefault(null, key));
  const set = (key) => (e) => setEdits((prev) => ({ ...prev, [key]: e.target.value }));

  const run = async (job, close) => {
    setError('');
    setSaving(true);
    try { await job(); runSync(); close(); } catch (err) { console.error(err); setError('تعذّر الحفظ. حاول مرة أخرى.'); setSaving(false); }
  };

  const saveExisting = (close) => {
    if (!picked) return setError('اختر الفرد أولًا');
    if (!priestId) return setError('اختر أب الاعتراف');
    return run(() => updateRow('people', picked.id, { confessor_id: priestId }), close);
  };

  const saveNew = (close) => {
    if (!get('full_name').trim()) return setError('اكتب اسم الفرد');
    if (!get('confessor_id') || get('confessor_id') === OTHER) return setError('اختر أب الاعتراف من القائمة');
    const now = new Date().toISOString();
    return run(() => createRow('people', {
      id: newId(), church_id: user?.church_id ?? null, family_id: null, person_no: null,
      full_name: get('full_name').trim(), ...personFieldsFromForm(get), created_at: now, updated_at: now,
    }), close);
  };

  return (
    <BottomSheet title="إضافة معترف" onClose={onClose}>
      {(close) => (
        <div className="space-y-4 pb-2">
          <div className="flex gap-2">
            <button type="button" onClick={() => { setMode('existing'); setError(''); }} className={`${TAB} ${mode === 'existing' ? 'bg-navy text-white border-navy' : 'bg-white text-navy'}`}>إضافة معترف من داخل الكنيسة</button>
            <button type="button" onClick={() => { setMode('new'); setError(''); }} className={`${TAB} ${mode === 'new' ? 'bg-navy text-white border-navy' : 'bg-white text-navy'}`}>إضافة معترف من خارج الكنيسة</button>
          </div>

          {mode === 'existing' ? (
            <>
              <button
                type="button"
                onClick={() => { openPickSearch({ mode: 'confession', intent: 'add', purpose: 'sheet', returnTo: '/my-children', keepPersonId: picked?.id || null }); close(); }}
                className="flex w-full items-center gap-2 rounded-lg border bg-white px-3 text-right"
              >
                <Search className="w-5 h-5 text-gray-400" />
                <span className="flex-1 p-3 text-gray-500">{picked ? 'تغيير الشخص' : 'ابحث باسم الفرد أو الأسرة'}</span>
              </button>
              {picked && (
                <>
                  <p className="flex items-center gap-2 bg-green-50 text-green-800 rounded-lg p-3 font-bold"><Check className="w-5 h-5" /> {picked.full_name}</p>
                  <Field label="أب الاعتراف">
                    <select value={priestId} onChange={(e) => setPriestId(e.target.value)} className={inputClass}>
                      <option value="">—</option>
                      {priests.map((p) => <option key={p.id} value={p.id}>{lookupLabel(p, picked.gender)}</option>)}
                    </select>
                  </Field>
                </>
              )}
              <ErrorText>{error}</ErrorText>
              <button type="button" disabled={saving} onClick={() => saveExisting(close)} className="w-full bg-maroon text-white text-lg font-bold p-3.5 rounded-xl disabled:opacity-60">إضافة للمعترفين</button>
            </>
          ) : (
            <>
              <PersonFields get={get} set={set} lookups={data.lookup_values} showContact />
              <ErrorText>{error}</ErrorText>
              <button type="button" disabled={saving} onClick={() => saveNew(close)} className="w-full bg-maroon text-white text-lg font-bold p-3.5 rounded-xl disabled:opacity-60">حفظ المعترف</button>
            </>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
