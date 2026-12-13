import { useState } from 'react';
import { X, Save } from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { updateRow } from '../../db';
import { diffPatch, personFieldsFromForm, personFormDefault, useTables, today } from '../../data.js';
import { ErrorText } from '../../components/ui.jsx';
import PersonFields from '../../components/PersonFields.jsx';
import { activeMemberOf, applyCommunionTick } from '../../communion/membership.js';

// Edit one family member in a dialog (same fields and saving rules as the mobile person form)
export default function PersonModal({ person, family, lookups, onClose, next, onNext }) {
  const { user, runSync } = useAuth();
  const { data } = useTables(['communion_members', 'person_events']);
  const canCommunion = user?.role !== 'caller';
  const [edits, setEdits] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const isListed = Boolean(activeMemberOf(data.communion_members, person.id));
  const get = (key) => {
    if (key in edits) return edits[key];
    if (key === 'needs_communion') return isListed ? '1' : '';
    return personFormDefault(person, key);
  };
  const set = (key) => (e) => setEdits((prev) => ({ ...prev, [key]: e.target.value }));

  // goNext = true: after saving open the next family member instead of closing
  const save = async (goNext) => {
    const fields = { full_name: get('full_name').trim(), ...personFieldsFromForm(get, person.extra) };
    if (!fields.full_name) return setError('اكتب اسم الفرد');
    setSaving(true);
    try {
      await updateRow('people', person.id, diffPatch(person, fields));
      // the head of the family: his name is the family's name
      const relLabel = lookups.find((l) => l.id === fields.relation_id)?.label;
      const isHead = relLabel === 'رب الأسرة' || String(person.person_no).trim() === '1';
      if (isHead && family.family_name !== fields.full_name) await updateRow('families', family.id, { family_name: fields.full_name });
      if (canCommunion && ('needs_communion' in edits || edits.communion_today)) {
        await applyCommunionTick({ personId: person.id, wanted: Boolean(get('needs_communion')), members: data.communion_members, churchId: user?.church_id, events: data.person_events, recordOn: edits.communion_today ? (edits.communion_on || today()) : null });
      }
      runSync();
      if (goNext && next) onNext(next); else onClose();
    } catch (err) {
      console.error(err);
      setError('تعذّر الحفظ. حاول مرة أخرى.');
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-2 sm:p-6" role="dialog" aria-modal="true">
      <form onSubmit={(e) => { e.preventDefault(); save(false); }} noValidate className="bg-cream rounded-2xl shadow-xl w-full max-w-xl max-h-full flex flex-col">
        <header className="flex items-center justify-between p-4 border-b bg-white rounded-t-2xl">
          <h2 className="text-xl font-extrabold text-navy">تعديل بيانات {person.full_name}</h2>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="p-2"><X className="w-5 h-5" /></button>
        </header>
        <div className="p-4 space-y-4 overflow-y-auto">
          <PersonFields get={get} set={set} lookups={lookups} showRelation showContact showCommunion={canCommunion} />
          <ErrorText>{error}</ErrorText>
        </div>
        <footer className="p-4 border-t bg-white rounded-b-2xl flex flex-col-reverse sm:flex-row gap-3">
          {next && (
            <button type="button" disabled={saving} onClick={() => save(true)} className="flex-1 bg-navy text-white text-lg font-bold p-3 rounded-xl flex items-center justify-center gap-2 disabled:opacity-60">
              <Save className="w-5 h-5" /> حفظ وجلب {next.full_name?.split(' ')[0] || 'التالي'}
            </button>
          )}
          <button type="submit" disabled={saving} className="flex-1 bg-maroon text-white text-lg font-bold p-3 rounded-xl flex items-center justify-center gap-2 disabled:opacity-60">
            <Save className="w-5 h-5" /> حفظ وإغلاق
          </button>
        </footer>
      </form>
    </div>
  );
}
