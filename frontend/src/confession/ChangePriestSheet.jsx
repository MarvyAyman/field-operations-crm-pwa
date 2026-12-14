import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import BottomSheet from '../components/BottomSheet.jsx';
import ConfessorFields from '../components/ConfessorFields.jsx';
import { ErrorText } from '../components/ui.jsx';
import { useAuth } from '../auth.jsx';
import { updateRow } from '../db';
import { OTHER, personFieldsFromForm, personFormDefault } from '../data.js';

// «تعديل أب الاعتراف»: the same priest fields as the person form (main priest, «آخر…», more priests)
export default function ChangePriestSheet({ row, priests, onClose }) {
  const { runSync } = useAuth();
  const person = row.person;
  const [edits, setEdits] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const get = (key) => (key in edits ? edits[key] : personFormDefault(person, key));
  const set = (key) => (e) => { setError(''); setEdits((prev) => ({ ...prev, [key]: e.target.value })); };

  const save = async (close) => {
    if (get('confessor_id') === OTHER && !get('confessor_other').trim()) return setError('اكتب اسم أب الاعتراف');
    if (get('confessor_more').some((c) => c.v === OTHER && !(c.other || '').trim())) return setError('اكتب اسم أب الاعتراف أو احذف الخانة');
    setSaving(true);
    try {
      const { confessor_id, extra } = personFieldsFromForm(get, person.extra);   // only the priest columns change
      await updateRow('people', person.id, { confessor_id, extra });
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
    <BottomSheet title="تعديل أب الاعتراف" onClose={onClose}>
      {(close) => (
        <div className="space-y-4 pb-2">
          <p className="text-lg font-bold text-navy">{row.name}</p>
          <ConfessorFields get={get} set={set} confessors={priests} gender={person.gender} />
          {outside && (
            <div className="flex gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <p>أب الاعتراف الأساسي من خارج القائمة، فلن يظهر <b>{row.name}</b> في قائمة الاعتراف بعد الحفظ، وسيبقى اسم الأب محفوظًا في بياناته.</p>
            </div>
          )}
          <ErrorText>{error}</ErrorText>
          <button type="button" disabled={saving} onClick={() => save(close)} className="w-full rounded-xl bg-maroon p-3.5 text-lg font-bold text-white disabled:opacity-60">حفظ</button>
        </div>
      )}
    </BottomSheet>
  );
}
