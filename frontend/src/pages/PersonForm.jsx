import { useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Save, Trash2, UserPlus, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { createRow, updateRow, deleteRow } from '../db';
import { useTables, newId, today, diffPatch, nextPersonNo, personFieldsFromForm, personFormDefault } from '../data.js';
import { PageHeader, ErrorText, Loading, NotFound } from '../components/ui.jsx';
import { useLeaveGuard } from '../useLeaveGuard.js';
import LeaveDialog from '../components/LeaveDialog.jsx';
import PersonFields from '../components/PersonFields.jsx';
import { activeMemberOf, applyCommunionTick } from '../communion/membership.js';

// Add a person to a family (/family/:familyId/person/add)  or  edit one (/person/:personId/edit)
export default function PersonForm() {
  const { familyId: familyParam, personId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, runSync } = useAuth();
  const { data, loading } = useTables(['families', 'people', 'lookup_values', 'communion_members', 'person_events']);

  const editing = Boolean(personId);
  const original = data.people.find((p) => p.id === personId);
  const familyId = editing ? original?.family_id : familyParam;
  const family = data.families.find((f) => f.id === familyId);

  const [edits, setEdits] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const nameRef = useRef(null);
  const guard = useLeaveGuard(Object.keys(edits).length > 0);   // typed but not saved asks before leaving

  const canCommunion = user?.role !== 'caller';   // the call-center role does not get this data
  const isListed = Boolean(activeMemberOf(data.communion_members, personId));
  const get = (key) => {
    if (key in edits) return edits[key];
    if (key === 'needs_communion') return isListed ? '1' : '';
    return personFormDefault(original, key);
  };
  const set = (key) => (e) => setEdits((prev) => ({ ...prev, [key]: e.target.value }));

  const members = data.people.filter((p) => p.family_id === familyId);

  if (loading) return <Loading />;
  if (!family || (editing && !original)) return <NotFound back="/" />;

  const back = `/family/${familyId}`;
  const backState = location.state?.edit ? { edit: true } : undefined; // came from the family page in edit mode

  // after = 'close' -> back to the family | 'more' -> keep the form open for the next person
  const save = async (after) => {
    setError('');
    setNotice('');

    const fields = { full_name: get('full_name').trim(), ...personFieldsFromForm(get, original?.extra) };

    // "save and close" with an empty form just closes (nothing to save)
    if (!fields.full_name && after === 'close' && !editing && Object.keys(edits).every((k) => !String(edits[k] ?? '').trim())) {
      guard.allow();
      navigate(back, { replace: true, state: backState });
      return;
    }
    if (!fields.full_name) return setError('اكتب اسم الفرد');

    setSaving(true);
    try {
      if (editing) {
        await updateRow('people', personId, diffPatch(original, fields));
        // the head of the family: his name is the family's name
        const relLabel = data.lookup_values.find((l) => l.id === fields.relation_id)?.label;
        const isHead = relLabel === 'رب الأسرة' || String(original.person_no).trim() === '1';
        if (isHead && family.family_name !== fields.full_name) await updateRow('families', familyId, { family_name: fields.full_name });
        if (canCommunion && ('needs_communion' in edits || edits.communion_today)) {
          const wanted = Boolean(get('needs_communion'));
          await applyCommunionTick({ personId, wanted, members: data.communion_members, churchId: user?.church_id, events: data.person_events, recordOn: edits.communion_today ? (edits.communion_on || today()) : null });
        }
      } else {
        const now = new Date().toISOString();
        const newPersonId = newId();
        await createRow('people', {
          id: newPersonId, church_id: user?.church_id ?? null, family_id: familyId, person_no: nextPersonNo(data.people, familyId), ...fields, created_at: now, updated_at: now,
        });
        if (canCommunion && edits.needs_communion) {
          await applyCommunionTick({ personId: newPersonId, wanted: true, members: [], churchId: user?.church_id, recordOn: edits.communion_today ? (edits.communion_on || today()) : null });
        }
      }
      runSync();
      if (after === 'more') {
        // stored -> empty form for the next person (same family, nothing else to choose)
        setEdits({});
        setNotice(`تم حفظ «${fields.full_name}». أضف الفرد التالي.`);
        setSaving(false);
        nameRef.current?.focus();
        return;
      }
      guard.allow();
      navigate(back, { replace: true, state: backState });
    } catch (err) {
      console.error(err);
      setError('تعذّر الحفظ على الجهاز. حاول مرة أخرى.');
      setSaving(false);
    }
  };

  const handleSave = (e) => { e.preventDefault(); save('close'); };

  const handleDelete = async () => {
    if (!window.confirm(`حذف ${original.full_name}؟`)) return;
    await deleteRow('people', personId);
    runSync();
    guard.allow();
    navigate(back, { replace: true, state: backState });
  };

  return (
    <div className="pb-20">
      <LeaveDialog guard={guard} onSave={() => save('close')} saveLabel={editing ? 'حفظ التعديل' : 'حفظ الفرد'} />
      <PageHeader title={editing ? 'تعديل فرد' : 'إضافة فرد'} subtitle={family.family_name} back={back} backState={backState} />

      <form className="p-4 space-y-4" onSubmit={handleSave} noValidate>
        {!editing && members.length > 0 && (
          <div className="rounded-xl bg-white shadow-sm p-3">
            <p className="text-sm text-gray-500 mb-2">أفراد الأسرة المضافون ({members.length})</p>
            <div className="flex flex-wrap gap-2">
              {members.map((m) => (
                <span key={m.id} className="bg-navy/10 text-navy rounded-full px-3 py-1 text-sm font-bold">{m.full_name}</span>
              ))}
            </div>
          </div>
        )}

        {notice && (
          <p role="status" className="p-3 rounded-lg bg-green-50 text-green-800 text-sm font-bold flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0" /> {notice}
          </p>
        )}

        <PersonFields get={get} set={set} lookups={data.lookup_values} showRelation showContact showCommunion={canCommunion} nameRef={nameRef} />

        <ErrorText>{error}</ErrorText>

        {editing ? (
          <button
            type="submit"
            disabled={saving}
            className="w-full bg-maroon text-white text-lg font-bold p-4 rounded-xl flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Save className="w-6 h-6" /> حفظ
          </button>
        ) : (
          <div className="space-y-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => save('more')}
              className="w-full bg-maroon text-white text-lg font-bold p-4 rounded-xl flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <UserPlus className="w-6 h-6" /> حفظ وإضافة فرد آخر
            </button>
            <button
              type="submit"
              disabled={saving}
              className="w-full bg-white text-maroon border-2 border-maroon text-lg font-bold p-4 rounded-xl flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Save className="w-6 h-6" /> حفظ وإغلاق
            </button>
          </div>
        )}

        {editing && (
          <button type="button" onClick={handleDelete} className="w-full text-red-600 font-bold p-3 flex items-center justify-center gap-2">
            <Trash2 className="w-5 h-5" /> حذف الفرد
          </button>
        )}
      </form>
    </div>
  );
}
