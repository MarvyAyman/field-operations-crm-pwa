import { useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ChevronRight, MapPin, Pencil, Phone, Save } from 'lucide-react';
import { useAuth } from '../../auth.jsx';
import { createRow, updateRow } from '../../db';
import { useTables, newId, sortPeople, personPhones, confessorNames, lookupLabel, areaLabel, buildingLabel, inputClass } from '../../data.js';
import { Loading, NotFound } from '../../components/ui.jsx';
import { useServerList } from '../callApi.js';
import PersonModal from '../components/PersonModal.jsx';
import CallPanel from '../components/CallPanel.jsx';
import CallTable from '../components/CallTable.jsx';

const NAMES = ['areas', 'streets', 'buildings', 'families', 'people', 'family_internal_notes', 'lookup_values'];

// One family: where it lives, its members (editable), the internal note, and how the call ended
export default function DeskFamily() {
  const { familyId } = useParams();
  const { state: nav } = useLocation();
  const backTo = nav?.back || '/desk/families';        // back to the area the family was opened from
  const { user, runSync } = useAuth();
  const { data, loading } = useTables(NAMES);
  const calls = useServerList(`/call-logs/?family=${familyId}`);

  const [editing, setEditing] = useState(null);       // the person being edited
  const [noteText, setNoteText] = useState(null);     // null = untouched
  const [noteSaved, setNoteSaved] = useState(false);

  const family = data.families.find((f) => f.id === familyId);
  const building = data.buildings.find((b) => b.id === family?.building_id);
  const street = data.streets.find((s) => s.id === building?.street_id);
  const area = data.areas.find((a) => a.id === street?.area_id);
  const noteRow = data.family_internal_notes.find((n) => n.family_id === familyId);
  const people = useMemo(() => sortPeople(data.people.filter((p) => p.family_id === familyId)), [data.people, familyId]);
  const labelOf = (id, gender) => { const l = data.lookup_values.find((x) => x.id === id); return l ? lookupLabel(l, gender) : ''; };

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

  const place = [
    ['المنطقة', area && areaLabel(area)], ['الشارع', street?.name], ['المبنى', building && buildingLabel(building)],
    ['الدور', family.floor_no], ['رقم الشقة', family.apartment_no], ['عن العمارة', building?.notes],
  ];

  return (
    <div className="space-y-6">
      <Link to={backTo} className="inline-flex items-center gap-1 text-maroon font-bold"><ChevronRight className="w-5 h-5" /> {nav?.backLabel || 'رجوع للبحث'}</Link>

      <header className="bg-white rounded-2xl shadow-sm p-4 lg:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-navy">أسرة {family.family_name}</h1>
          {area && <p className="text-gray-600 mt-1">{areaLabel(area)}</p>}
        </div>
        {family.primary_phone && (
          <a href={`tel:${family.primary_phone}`} className="flex items-center gap-2 bg-navy text-white font-bold px-5 py-3 rounded-xl" dir="ltr">
            <Phone className="w-5 h-5" /> {family.primary_phone}
          </a>
        )}
      </header>

      <section className="bg-white rounded-2xl shadow-sm p-5">
        <h2 className="flex items-center gap-2 text-xl font-extrabold text-navy mb-3"><MapPin className="w-5 h-5" /> بيانات الموقع والمنزل</h2>
        <dl className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 gap-4">
          {place.filter(([, v]) => v).map(([k, v]) => (
            <div key={k}><dt className="text-sm text-gray-500">{k}</dt><dd className="font-bold text-navy">{v}</dd></div>
          ))}
        </dl>
      </section>

      <section className="bg-white rounded-2xl shadow-sm overflow-hidden">
        <h2 className="p-4 text-xl font-extrabold text-navy">أفراد الأسرة ({people.length})</h2>
        <div className="overflow-x-auto"><table className="w-full min-w-[40rem] text-right">
          <thead className="bg-gray-100 text-navy">
            <tr><th className="p-3">الاسم</th><th className="p-3">صلة القرابة</th><th className="p-3">الهاتف</th><th className="p-3">المهنة</th><th className="p-3">أب الاعتراف</th><th className="p-3">الميلاد</th></tr>
          </thead>
          <tbody>
            {people.map((p) => (
              <tr key={p.id} className="border-t border-gray-100">
                <td className="p-3">
                  <button type="button" onClick={() => setEditing(p)} className="flex items-center gap-2 font-bold text-navy hover:text-maroon">
                    <Pencil className="w-4 h-4" /> {p.full_name}
                  </button>
                </td>
                <td className="p-3">{labelOf(p.relation_id, p.gender) || p.extra?.relation_other || '—'}</td>
                <td className="p-3" dir="ltr">{personPhones(p).join(' / ') || '—'}</td>
                <td className="p-3">{p.job || '—'}</td>
                <td className="p-3">{confessorNames(p, data.lookup_values).join('، ') || '—'}</td>
                <td className="p-3">{p.birth_date || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </section>

      <section className="bg-white rounded-2xl shadow-sm p-5 space-y-3">
        <h2 className="text-xl font-extrabold text-navy">ملاحظة داخلية للفريق</h2>
        <textarea value={note} onChange={(e) => { setNoteText(e.target.value); setNoteSaved(false); }} rows={3} placeholder="اكتبي ملاحظة داخلية للفريق…" className={inputClass} />
        <div className="flex items-center gap-4">
          <button type="button" disabled={noteText === null} onClick={saveNote} className="bg-navy text-white font-bold px-5 py-2.5 rounded-xl flex items-center gap-2 disabled:opacity-40"><Save className="w-4 h-4" /> حفظ الملاحظة</button>
          {noteSaved && <span className="text-green-700 font-bold">تم الحفظ</span>}
        </div>
      </section>

      <CallPanel familyId={familyId} onSaved={calls.reload} />

      <section className="bg-white rounded-2xl shadow-sm overflow-hidden">
        <h2 className="p-4 text-xl font-extrabold text-navy">اتصالات سابقة بهذه الأسرة</h2>
        <CallTable rows={calls.rows} familyName={() => family.family_name} showCaller showDay />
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
