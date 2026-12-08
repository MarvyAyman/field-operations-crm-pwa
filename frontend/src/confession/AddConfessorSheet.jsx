import { useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import BottomSheet from '../components/BottomSheet.jsx';
import PersonFields from '../components/PersonFields.jsx';
import { Field, ErrorText } from '../components/ui.jsx';
import { useAuth } from '../auth.jsx';
import { createRow, updateRow } from '../db';
import { inputClass, lookupLabel, newId, personFieldsFromForm, personFormDefault, searchKey, addressLookup, OTHER } from '../data.js';

const TAB = 'px-4 py-2 rounded-full text-sm font-bold border';

// "إضافة معترف": pick a person who is already in a family, or make a new person without a family
export default function AddConfessorSheet({ data, priests, onClose }) {
  const { user, runSync } = useAuth();
  const [mode, setMode] = useState('existing');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // --- existing person
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState(null);
  const [priestId, setPriestId] = useState('');
  const families = useMemo(() => new Map(data.families.map((f) => [f.id, f])), [data.families]);
  const addressOf = useMemo(() => addressLookup(data), [data.families, data.buildings, data.streets, data.areas]); // eslint-disable-line react-hooks/exhaustive-deps
  const index = useMemo(() => data.people.filter((p) => !p.deleted_at).map((p) => ({ p, key: searchKey(`${p.full_name} ${families.get(p.family_id)?.family_name || ''} ${addressOf(p.family_id)}`) })), [data.people, families, addressOf]);
  const needle = searchKey(q);
  const matches = needle.length < 2 ? [] : index.filter((x) => x.key.includes(needle)).slice(0, 20);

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
            <button type="button" onClick={() => { setMode('existing'); setError(''); }} className={`${TAB} ${mode === 'existing' ? 'bg-navy text-white border-navy' : 'bg-white text-navy'}`}>من الأسر</button>
            <button type="button" onClick={() => { setMode('new'); setError(''); }} className={`${TAB} ${mode === 'new' ? 'bg-navy text-white border-navy' : 'bg-white text-navy'}`}>فرد جديد</button>
          </div>

          {mode === 'existing' ? (
            <>
              <label className="flex items-center gap-2 bg-white border rounded-lg px-3">
                <Search className="w-5 h-5 text-gray-400" />
                <input value={q} onChange={(e) => { setQ(e.target.value); setPicked(null); }} placeholder="ابحث باسم الفرد أو الأسرة" className="flex-1 p-3 outline-none bg-transparent" />
              </label>
              {!picked && matches.length === 0 && needle.length >= 2 && <p className="text-center text-gray-500">لا توجد نتائج</p>}
              {!picked && (
                <ul className="divide-y bg-white rounded-xl border max-h-64 overflow-y-auto">
                  {matches.map(({ p }) => (
                    <li key={p.id}>
                      <button type="button" onClick={() => { setPicked(p); setPriestId(p.confessor_id || ''); }} className="w-full text-right p-3 flex items-center justify-between">
                        <span><span className="font-bold text-navy">{p.full_name}</span><span className="block text-xs text-gray-500">{addressOf(p.family_id) || (families.has(p.family_id) ? 'بدون عنوان' : 'بدون أسرة')}</span></span>
                        {p.confessor_id && <span className="text-xs text-green-700">له أب اعتراف</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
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
