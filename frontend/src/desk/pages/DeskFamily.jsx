import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, MapPin, Pencil, Save, X, Building2 } from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { createRow, updateRow } from '../../db';
import { useTables, newId, sortPeople, nextPersonNo, personFormDefault, personFieldsFromForm, diffPatch, areaLabel, buildingLabel, inputClass } from '../../data.js';
import { Loading, NotFound } from '../../components/ui.jsx';
import { useServerList } from '../callApi.js';
import PersonModal from '../components/PersonModal.jsx';
import CallPanel from '../components/CallPanel.jsx';
import CallTable from '../components/CallTable.jsx';
import FamilyMembersTable from '../components/FamilyMembersTable.jsx';
import PlaceEditor from '../components/PlaceEditor.jsx';
import { placeOf, savePlace } from '../placeEdit.js';

const NAMES = ['areas', 'streets', 'buildings', 'families', 'people', 'family_internal_notes', 'lookup_values'];

// One family: where it lives, its members (editable), the internal note, and how the call ended
export default function DeskFamily() {
  const { familyId } = useParams();
  const { state: nav } = useLocation();
  const navigate = useNavigate();
  const backTo = nav?.back || '/desk/families';        // back to the area the family was opened from
  const { user, runSync } = useAuth();
  const { data, loading } = useTables(NAMES);
  const calls = useServerList(`/call-logs/?family=${familyId}`);

  const [editing, setEditing] = useState(null);       // the person opened in the full form (the «⋯» button of a row)
  const [editMode, setEditMode] = useState(false);    // the pencil beside the head's name: location + table become inputs
  const [drafts, setDrafts] = useState({});           // { rowId: { key: value } } — changes not saved yet
  const [newRows, setNewRows] = useState([]);         // rows added in edit mode
  const [loc, setLoc] = useState({});                 // { floor_no, apartment_no, building_notes } drafts
  const [placeDraft, setPlaceDraft] = useState(null);  // { moved, areaId, streetId, buildingId, ... } while the place is being changed
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [noteText, setNoteText] = useState(null);     // null = untouched
  const [noteSaved, setNoteSaved] = useState(false);

  const family = data.families.find((f) => f.id === familyId);
  const building = data.buildings.find((b) => b.id === family?.building_id);
  const street = data.streets.find((s) => s.id === building?.street_id);
  const area = data.areas.find((a) => a.id === street?.area_id);
  const noteRow = data.family_internal_notes.find((n) => n.family_id === familyId);
  const people = useMemo(() => sortPeople(data.people.filter((p) => p.family_id === familyId)), [data.people, familyId]);
  const isHeadOf = (p) => data.lookup_values.find((l) => l.id === p.relation_id)?.label === 'رب الأسرة' || String(p.person_no).trim() === '1';
  const head = people.find(isHeadOf) || people[0] || null;
  // the families queued by the list the caller came from (area order + filter): «حفظ وجلب الأسرة التالية» goes to the next one
  const queue = nav?.queue || [];
  const nextId = queue[queue.indexOf(familyId) + 1];
  const nextFamily = queue.includes(familyId) ? data.families.find((f) => f.id === nextId) : null;

  if (loading) return <Loading />;
  if (!family) return <NotFound back={backTo} />;

  const note = noteText ?? noteRow?.note ?? '';
  const saveNote = async () => {
    const now = new Date().toISOString();
    if (noteRow) await updateRow('family_internal_notes', noteRow.id, { note });
    else await createRow('family_internal_notes', { id: newId(), church_id: user?.church_id ?? null, family_id: familyId, note, created_at: now, updated_at: now });
    runSync();
    setNoteText(null);
    setNoteSaved(true);
  };

  const rows = [...people.map((p) => ({ id: p.id, person: p, isNew: false })), ...newRows.map((r) => ({ id: r.id, person: null, isNew: true }))];
  const get = (row, key) => {
    const d = drafts[row.id];
    if (d && key in d) return d[key];
    return personFormDefault(row.person, key) ?? '';
  };
  const set = (row, key, value) => setDrafts((prev) => ({ ...prev, [row.id]: { ...prev[row.id], [key]: value } }));
  const dirty = Object.keys(drafts).length > 0 || Object.keys(loc).length > 0 || Boolean(placeDraft);
  const placeVal = placeDraft || placeOf(family, data);
  const chosenBuilding = data.buildings.find((b) => b.id === placeVal.buildingId);
  const setPlace = (next) => {
    setPlaceDraft(next);
    if (next.buildingId !== placeVal.buildingId || next.moved !== placeVal.moved) setLoc((l) => { const n = { ...l }; delete n.building_notes; return n; });   // the notes belong to the building chosen
  };
  const locGet = (key, fallback) => (key in loc ? loc[key] : fallback ?? '');

  const startEdit = () => { setEditMode(true); setSaveError(''); };
  const cancelEdit = () => {
    if (dirty && !window.confirm('تجاهل التعديلات التي لم تُحفظ؟')) return;
    setEditMode(false); setDrafts({}); setNewRows([]); setLoc({}); setPlaceDraft(null); setSaveError('');
  };
  const addRow = () => setNewRows((r) => [...r, { id: `new-${newId()}` }]);
  const removeNew = (id) => { setNewRows((r) => r.filter((x) => x.id !== id)); setDrafts((d) => { const n = { ...d }; delete n[id]; return n; }); };

  // the call status of one person: saved at once, with the time of the call
  const setStatus = async (p, slot, key) => {
    const [k, at] = slot === 2 ? ['call_status2', 'call_status2_at'] : ['call_status', 'call_status_at'];
    const extra = { ...(p.extra || {}) };
    if (key) { extra[k] = key; extra[at] = new Date().toISOString(); } else { delete extra[k]; delete extra[at]; }
    await updateRow('people', p.id, { extra: Object.keys(extra).length ? extra : null });
    runSync();
  };

  const saveAll = async () => {
    for (const r of newRows) {
      if (drafts[r.id] && !String(drafts[r.id].full_name || '').trim() && Object.keys(drafts[r.id]).length) return setSaveError('اكتب اسم الفرد في الصف الجديد أو احذف الصف');
    }
    setSaving(true); setSaveError('');
    try {
      const now = new Date().toISOString();
      let created = 0;
      for (const p of people) {
        const d = drafts[p.id];
        if (!d) continue;
        const row = { id: p.id, person: p };
        const g = (k) => get(row, k);
        const name = String(g('full_name')).trim();
        if (!name) { setSaving(false); return setSaveError(`اسم الفرد لا يمكن أن يكون فارغاً (${p.full_name})`); }
        const fields = { full_name: name, ...personFieldsFromForm(g, p.extra) };
        const patch = diffPatch(p, fields);
        if (Object.keys(patch).length) await updateRow('people', p.id, patch);
        if (isHeadOf(p) && family.family_name !== name) await updateRow('families', family.id, { family_name: name });
      }
      for (const r of newRows) {
        const d = drafts[r.id];
        const name = String(d?.full_name || '').trim();
        if (!name) continue;
        const g = (k) => (d && k in d ? d[k] : personFormDefault(null, k) ?? '');
        await createRow('people', { id: newId(), church_id: user?.church_id ?? null, family_id: familyId, person_no: String(Number(nextPersonNo(people, familyId)) + created), full_name: name, ...personFieldsFromForm(g, null), created_at: now, updated_at: now });
        created += 1;
      }
      let placeFields = {};
      if (placeDraft) {
        const res = await savePlace(placeDraft, data, user?.church_id ?? null);
        if (res.error) { setSaving(false); return setSaveError(res.error); }
        placeFields = { building_id: res.building_id, moved: res.moved };
      }
      const famPatch = diffPatch(family, { ...placeFields, floor_no: locGet('floor_no', family.floor_no).trim() || null, apartment_no: locGet('apartment_no', family.apartment_no).trim() || null });
      if (Object.keys(famPatch).length) await updateRow('families', family.id, famPatch);
      const targetBuildingId = placeFields.building_id || building?.id;
      const targetBuilding = data.buildings.find((b) => b.id === targetBuildingId);
      if (targetBuildingId && !placeVal.moved && 'building_notes' in loc) {
        const bn = loc.building_notes.trim() || null;
        if (bn !== (targetBuilding?.notes || null)) await updateRow('buildings', targetBuildingId, { notes: bn });
      }
      runSync();
      setEditMode(false); setDrafts({}); setNewRows([]); setLoc({}); setPlaceDraft(null);
    } catch (err) {
      console.error(err);
      setSaveError('تعذّر الحفظ. حاول مرة أخرى.');
    }
    setSaving(false);
  };

  const place = [['المنطقة', area && areaLabel(area)], ['الشارع', street?.name], ['المبنى', building && buildingLabel(building)]];

  return (
    <div className="space-y-6">
      <Link to={backTo} className="inline-flex items-center gap-1 text-maroon font-bold"><ChevronRight className="w-5 h-5" /> {nav?.backLabel || 'رجوع للبحث'}</Link>

      <header className="bg-white rounded-2xl shadow-sm p-4 lg:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-2xl lg:text-3xl font-extrabold text-navy">{head?.full_name || `أسرة ${family.family_name}`}</h1>
            <p className="text-gray-600 mt-1">رب الأسرة{area ? ` · ${areaLabel(area)}` : ''}</p>
          </div>
          {!editMode && (
            <button type="button" onClick={startEdit} aria-label="تعديل بيانات الأسرة" title="تعديل بيانات الموقع وأفراد الأسرة" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-navy shadow-sm hover:text-maroon">
              <Pencil className="w-5 h-5" />
            </button>
          )}
        </div>
        {editMode ? (
          <div className="flex items-center gap-2">
            <button type="button" onClick={saveAll} disabled={saving} className="bg-maroon text-white font-bold px-5 py-2.5 rounded-xl flex items-center gap-2 disabled:opacity-60"><Save className="w-4 h-4" /> حفظ التعديلات</button>
            <button type="button" onClick={cancelEdit} disabled={saving} className="bg-white border border-gray-300 text-navy font-bold px-4 py-2.5 rounded-xl flex items-center gap-2"><X className="w-4 h-4" /> إلغاء</button>
          </div>
        ) : family.moved && (
          <span className="rounded-full bg-gray-100 px-4 py-2 font-bold text-gray-700">انتقلت إلى {area ? areaLabel(area) : 'كنيسة أخرى'}</span>
        )}
      </header>
      {editMode && <p role="status" className="rounded-xl bg-gold/15 border border-gold/40 px-4 py-2 text-sm font-bold text-navy">وضع التعديل: غيّر ما تريد في بيانات الموقع والجدول ثم اضغط «حفظ التعديلات». حالتا الاتصال بكل رقم تُحفظان فوراً.</p>}
      {saveError && <p role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-2 text-sm font-bold text-red-700">{saveError}</p>}

      <section className="bg-white rounded-2xl shadow-sm p-5 space-y-4">
        <h2 className="flex items-center gap-2 text-xl font-extrabold text-navy"><MapPin className="w-5 h-5" /> بيانات الموقع</h2>
        {editMode && <PlaceEditor place={placeVal} setPlace={setPlace} data={data} />}
        <dl className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-5 gap-4">
          {!editMode && place.filter(([, v]) => v).map(([k, v]) => (
            <div key={k}><dt className="text-sm text-gray-500">{k}</dt><dd className="font-bold text-navy">{v}</dd></div>
          ))}
          {!(editMode && placeVal.moved) && (
            <>
              <div>
                <dt className="text-sm text-gray-500">الدور</dt>
                <dd className="font-bold text-navy">{editMode ? <input aria-label="الدور" value={locGet('floor_no', family.floor_no)} onChange={(e) => setLoc((l) => ({ ...l, floor_no: e.target.value }))} className={inputClass} /> : (family.floor_no || '—')}</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">رقم الشقة</dt>
                <dd className="font-bold text-navy">{editMode ? <input aria-label="رقم الشقة" value={locGet('apartment_no', family.apartment_no)} onChange={(e) => setLoc((l) => ({ ...l, apartment_no: e.target.value }))} className={inputClass} /> : (family.apartment_no || '—')}</dd>
              </div>
            </>
          )}
        </dl>
        {!(editMode && placeVal.moved) && <div className="border-t pt-4">
          <h3 className="flex items-center gap-2 font-extrabold text-navy mb-2"><Building2 className="w-5 h-5" /> ملاحظات العمارة</h3>
          {editMode
            ? <textarea aria-label="ملاحظات العمارة" rows={2} value={locGet('building_notes', chosenBuilding?.notes)} onChange={(e) => setLoc((l) => ({ ...l, building_notes: e.target.value }))} className={inputClass} placeholder="مثال: الجرس معطل، اضرب على الباب" />
            : <p className="text-navy whitespace-pre-line">{building?.notes || '—'}</p>}
        </div>}
      </section>

      <section className="bg-white rounded-2xl shadow-sm overflow-hidden">
        <h2 className="p-4 text-xl font-extrabold text-navy">أفراد الأسرة ({people.length})</h2>
        <FamilyMembersTable
          rows={rows} lookups={data.lookup_values} editing={editMode} get={get} set={set}
          onStatus={setStatus} onDetails={setEditing} onAdd={addRow} onRemoveNew={removeNew}
        />
      </section>

      <section className="bg-white rounded-2xl shadow-sm p-5 space-y-3">
        <h2 className="text-xl font-extrabold text-navy">ملاحظة داخلية للفريق</h2>
        <textarea value={note} onChange={(e) => { setNoteText(e.target.value); setNoteSaved(false); }} rows={3} placeholder="اكتب ملاحظة داخلية للفريق…" className={inputClass} />
        <div className="flex items-center gap-4">
          <button type="button" disabled={noteText === null} onClick={saveNote} className="bg-navy text-white font-bold px-5 py-2.5 rounded-xl flex items-center gap-2 disabled:opacity-40"><Save className="w-4 h-4" /> حفظ الملاحظة</button>
          {noteSaved && <span className="text-green-700 font-bold">تم الحفظ</span>}
        </div>
      </section>

      <CallPanel familyId={familyId} onSaved={calls.reload} onClose={() => navigate(backTo)} nextName={nextFamily?.family_name} onNext={nextFamily ? () => navigate(`/desk/family/${nextFamily.id}`, { state: nav, replace: true }) : null} />

      <section className="bg-white rounded-2xl shadow-sm overflow-hidden">
        <h2 className="p-4 text-xl font-extrabold text-navy">اتصالات سابقة بهذه الأسرة</h2>
        <CallTable rows={calls.rows} familyName={() => family.family_name} showCaller showDay linkFamily={false} />
      </section>

      {editing && (
        <PersonModal
          key={editing.id}
          person={editing}
          family={family}
          lookups={data.lookup_values}
          onClose={() => setEditing(null)}
          next={people[people.findIndex((p) => p.id === editing.id) + 1] || null}
          onNext={setEditing}
        />
      )}
    </div>
  );
}
