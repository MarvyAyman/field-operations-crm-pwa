import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import BottomSheet from '../components/BottomSheet.jsx';
import PersonFields from '../components/PersonFields.jsx';
import OutsideConfessorFields from '../components/OutsideConfessorFields.jsx';
import { ErrorText } from '../components/ui.jsx';
import { useAuth } from '../auth.jsx';
import { updateRow } from '../db';
import { OTHER, personFieldsFromForm, personFormDefault } from '../data.js';

// «تعديل بيانات المعترف»: the person form (name, phone, priests…) for a confessor, whether he is in a church family or not
export default function EditConfessorSheet({ row, data, priests, onClose }) {
  const { runSync } = useAuth();
  const person = row.person;
  const [edits, setEdits] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  // the card shows the family's number when the person has none of his own: show it in the form too
  const get = (key) => {
    if (key in edits) return edits[key];
    const v = personFormDefault(person, key);
    return key === 'phone' && !v && !personFormDefault(person, 'phone2') ? (row.phone || '') : v;
  };
  const set = (key) => (e) => { setError(''); setEdits((prev) => ({ ...prev, [key]: e.target.value })); };

  const save = async (close) => {
    if (!get('full_name').trim()) return setError('اكتب اسم الفرد');
    if (get('confessor_id') === OTHER && !get('confessor_other').trim()) return setError('اكتب اسم أب الاعتراف');
    if (get('confessor_more').some((c) => c.v === OTHER && !(c.other || '').trim())) return setError('اكتب اسم أب الاعتراف أو احذف الخانة');
    setSaving(true);
    try {
      await updateRow('people', person.id, { full_name: get('full_name').trim(), ...personFieldsFromForm(get, person.extra) });
      runSync();
      close();
    } catch (err) {
      console.error(err);
      setError('تعذّر الحفظ. حاول مرة أخرى.');
      setSaving(false);
    }
  };

  // the main priest is not one of the church's priests: the person is saved, but leaves this list
  const outside = !priests.some((p) => p.id === get('confessor_id'));

  return (
    <BottomSheet title="تعديل بيانات المعترف" onClose={onClose}>
      {(close) => (
        <div className="space-y-4 pb-2">
          {person.family_id
            ? <PersonFields get={get} set={set} lookups={data.lookup_values} showContact />
            : <OutsideConfessorFields get={get} set={set} lookups={data.lookup_values} />}
          {outside && (
            <div className="flex gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <p>أب الاعتراف الأساسي من خارج القائمة، فلن يظهر <b>{get('full_name') || row.name}</b> في قائمة الاعتراف بعد الحفظ، وسيبقى اسم الأب محفوظًا في بياناته.</p>
            </div>
          )}
          <ErrorText>{error}</ErrorText>
          <button type="button" disabled={saving} onClick={() => save(close)} className="w-full rounded-xl bg-maroon p-3.5 text-lg font-bold text-white disabled:opacity-60">حفظ</button>
        </div>
      )}
    </BottomSheet>
  );
}
