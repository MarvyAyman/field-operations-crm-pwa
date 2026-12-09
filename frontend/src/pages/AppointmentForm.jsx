import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CalendarDays, Clock, Search, Trash2, X, Check, Users } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { createRow, updateRow, deleteRow } from '../db';
import { useTables, newId, today, inputClass, addressLookup } from '../data.js';
import { INDEX_TABLES, cachedIndex, runSearch, tokensOf } from '../searchIndex.js';
import { applyCommunionTick } from '../communion/membership.js';
import { KINDS, KIND_ORDER, PERSON_KINDS, hhmm, nextHalfHour, cachedPersonIndex, findPeople } from '../agenda/appointments.js';
import { priestsOf } from '../confession/confessors.js';
import BottomSheet from '../components/BottomSheet.jsx';
import { PageHeader, Field, ErrorText, Loading, NotFound } from '../components/ui.jsx';

const TABLES = [...INDEX_TABLES, 'appointments', 'communion_members'];

// New appointment (/agenda/new?date=&kind=&family=&person=) or edit one (/agenda/:appointmentId)
export default function AppointmentForm() {
  const { appointmentId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const { user, runSync } = useAuth();
  const { data, loading } = useTables(TABLES);
  const editing = Boolean(appointmentId);
  const original = data.appointments.find((a) => a.id === appointmentId && !a.deleted_at);

  const [edits, setEdits] = useState({});
  const [q, setQ] = useState('');
  const [priestPick, setPriestPick] = useState('');
  const [confirm, setConfirm] = useState(null);   // a person who is not in the communion list yet
  const [saved, setSaved] = useState(0);          // appointments saved with "save and add another"
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const searchRef = useRef(null);

  // what the form shows: my edit, else the saved appointment, else the link's prefill, else the default
  const qKind = params.get('kind');
  const prefKind = KIND_ORDER.includes(qKind) ? qKind : params.get('person') ? 'communion' : 'visit';
  const defaults = {
    kind: prefKind, date: params.get('date') || today(), time: nextHalfHour(), note: '', title: '', place: '',
    familyId: prefKind === 'visit' ? params.get('family') || '' : '', personId: prefKind === 'communion' ? params.get('person') || '' : '', addToList: false,
  };
  const fromRow = original && {
    kind: original.kind, date: original.starts_on, time: hhmm(original.starts_time), note: original.note || '',
    title: original.kind === 'meeting' ? original.title || '' : '', place: original.place || '',
    familyId: original.kind === 'visit' ? original.family_id || '' : '', personId: original.person_id || '', addToList: false,
  };
  const get = (key) => (key in edits ? edits[key] : fromRow?.[key] ?? defaults[key]);
  const set = (key) => (e) => setEdits((prev) => ({ ...prev, [key]: e.target.value }));
  const put = (patch) => setEdits((prev) => ({ ...prev, ...patch }));

  const kind = get('kind');
  const familyId = get('familyId');
  const personId = get('personId');
  const addressOf = useMemo(() => addressLookup(data), [data.families, data.buildings, data.streets, data.areas]); // eslint-disable-line react-hooks/exhaustive-deps
  const isPersonKind = PERSON_KINDS.includes(kind);
  const priests = priestsOf(data.lookup_values);
  const family = data.families.find((f) => f.id === familyId);
  const person = data.people.find((p) => p.id === personId);
  // ---- visit: the app's global search (families, members, phones, addresses, notes)
  const dq = useDeferredValue(q);   // typing stays smooth, the list follows a moment later
  const familyResults = kind === 'visit' && !familyId && dq.trim().length >= 2
    ? (runSearch(cachedIndex(data), dq, { filter: 'all', maxFamilies: 10 })?.families || []).slice(0, 10)
    : [];

  // ---- communion: everyone, the people already in the list first
  const tokens = tokensOf(dq);
  const personResults = isPersonKind && !personId && tokens.length > 0 && dq.trim().length >= 2
    ? findPeople(cachedPersonIndex(data), tokens, 20, kind)
    : [];

  if (loading) return <Loading />;
  if (editing && !original) return <NotFound back="/follow-up" backState={{ day: location.state?.from ?? null }} />;

  const chooseKind = (k) => { if (k !== kind) { put({ kind: k, familyId: '', personId: '', addToList: false, addPriestId: '' }); setQ(''); setError(''); } };
  const pickPerson = (row) => {
    if (kind === 'confession') { if (row.conf) put({ personId: row.p.id, addPriestId: '' }); else setConfirm(row); return; }
    if (row.state === 'active') put({ personId: row.p.id, addToList: false });
    else setConfirm(row);
  };
  const clearTarget = () => { put({ familyId: '', personId: '', addToList: false, addPriestId: '' }); setQ(''); setTimeout(() => searchRef.current?.focus(), 50); };

  const save = async (again) => {
    setError('');
    if (!get('date')) return setError('اختر تاريخ الموعد');
    if (kind === 'visit' && !family) return setError('اختر الأسرة');
    if (isPersonKind && !person) return setError('اختر الشخص');
    if (kind === 'meeting' && !get('title').trim()) return setError('اكتب عنوان الاجتماع');
    setSaving(true);
    try {
      const fields = {
        kind, starts_on: get('date'), starts_time: get('time') || null, note: get('note').trim() || null,
        family_id: kind === 'visit' ? family.id : isPersonKind ? person.family_id || null : null,
        person_id: isPersonKind ? person.id : null,
        title: kind === 'visit' ? family.family_name : isPersonKind ? person.full_name : get('title').trim(),
        place: kind === 'meeting' ? get('place').trim() || null : null,
      };
      if (kind === 'communion' && get('addToList')) {
        await applyCommunionTick({ personId: person.id, wanted: true, members: data.communion_members, churchId: user?.church_id });
      }
      if (kind === 'confession' && get('addPriestId')) await updateRow('people', person.id, { confessor_id: get('addPriestId') });
      if (editing) await updateRow('appointments', original.id, fields);
      else {
        const now = new Date().toISOString();
        await createRow('appointments', { id: newId(), church_id: user?.church_id ?? null, ...fields, status: 'planned', created_at: now, updated_at: now });
      }
      runSync();
      if (again) {
        // same type (and the same day): everything else starts empty, e.g. several communions in a row
        setEdits({ kind, date: get('date') });
        setQ('');
        setSaved((n) => n + 1);
        setSaving(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setTimeout(() => searchRef.current?.focus({ preventScroll: true }), 80);
      } else navigate('/follow-up', { state: { day: get('date') }, replace: true });
    } catch (err) {
      console.error(err);
      setError('تعذّر الحفظ. حاول مرة أخرى.');
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('حذف هذا الموعد؟')) return;
    await deleteRow('appointments', original.id);
    runSync();
    navigate('/follow-up', { state: { day: original.starts_on }, replace: true });
  };

  // the chosen family / person, shown as a card with an X
  const chosen = kind === 'visit' && family
    ? { name: `أسرة ${family.family_name}`, sub: addressOf(family.id), Icon: Users }
    : isPersonKind && person ? { name: person.full_name, sub: addressOf(person.family_id), Icon: Users } : null;

  return (
    <div className="min-h-dvh pb-10">
      <PageHeader title={editing ? 'تعديل الموعد' : 'موعد جديد'} back="/follow-up" />
      <main className="space-y-4 p-4">
        {saved > 0 && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm font-bold text-green-800">تم حفظ الموعد ({saved}). أضف موعدًا آخر بنفس النوع.</p>}

        <label className="mx-auto flex w-fit items-center gap-2 rounded-2xl bg-gray-200/70 px-4 py-2.5 text-navy">
          <CalendarDays className="h-5 w-5" />
          <input type="date" aria-label="تاريخ الموعد" value={get('date')} onChange={set('date')} className="bg-transparent font-bold" />
        </label>

        <section>
          <h2 className="mb-2 font-bold text-navy">نوع الموعد</h2>
          <div className="grid grid-cols-4 gap-2">
            {KIND_ORDER.map((k) => {
              const { label, Icon } = KINDS[k];
              const on = kind === k;
              return (
                <button
                  key={k} type="button" onClick={() => chooseKind(k)} aria-pressed={on}
                  className={`flex flex-col items-center gap-2 rounded-2xl border-2 bg-white px-1 py-3 text-sm font-bold shadow-sm ${on ? 'border-maroon bg-maroon/5 text-maroon' : 'border-transparent text-navy'}`}
                >
                  <Icon className="h-8 w-8" />
                  {label}
                </button>
              );
            })}
          </div>
        </section>

        <Field label="الوقت">
          <label className="flex items-center justify-between gap-3 rounded-xl bg-white p-3 shadow-sm">
            <Clock className="h-6 w-6 text-navy" />
            <input type="time" aria-label="وقت الموعد" value={get('time')} onChange={set('time')} className="flex-1 bg-transparent text-lg font-bold text-navy outline-none" />
          </label>
        </Field>

        {kind === 'meeting' ? (
          <>
            <Field label="عنوان الاجتماع *">
              <input value={get('title')} onChange={set('title')} placeholder="مثال: اجتماع الخدام" className={inputClass} />
            </Field>
            <Field label="المكان (اختياري)">
              <input value={get('place')} onChange={set('place')} placeholder="مثال: قاعة الكنيسة" className={inputClass} />
            </Field>
          </>
        ) : (
          <section>
            <h2 className="mb-2 font-bold text-navy">{kind === 'visit' ? 'الأسرة' : 'الشخص'}</h2>
            {chosen ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-maroon/30 bg-maroon/5 p-3">
                <button type="button" onClick={clearTarget} aria-label="إزالة الاختيار" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-200 text-navy"><X className="h-5 w-5" /></button>
                <div className="min-w-0 flex-1 text-right">
                  <p className="truncate font-bold text-navy">{chosen.name}</p>
                  {chosen.sub && <p className="truncate text-xs text-gray-500">{chosen.sub}</p>}
                  {kind === 'communion' && get('addToList') && <p className="mt-0.5 text-xs font-bold text-green-700">سيُضاف إلى المتناولين عند الحفظ</p>}
                  {kind === 'confession' && get('addPriestId') && <p className="mt-0.5 text-xs font-bold text-green-700">سيُضاف إلى سجل الاعتراف عند الحفظ</p>}
                </div>
                <chosen.Icon className="h-7 w-7 shrink-0 text-maroon" />
              </div>
            ) : (
              <>
                <label className="flex items-center gap-2 rounded-xl bg-white p-3 shadow-sm">
                  <Search className="h-5 w-5 text-gray-400" />
                  <input
                    ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)}
                    placeholder={kind === 'visit' ? 'ابحث عن أسرة أو شخص أو عنوان أو تليفون' : 'ابحث عن اسم الشخص'}
                    className="min-w-0 flex-1 bg-transparent outline-none"
                  />
                </label>
                {kind === 'visit' && familyResults.length > 0 && (
                  <ul className="mt-2 space-y-2">
                    {familyResults.map((f) => (
                      <li key={f.id}>
                        <button type="button" onClick={() => { put({ familyId: f.id }); setQ(''); }} className="block w-full rounded-xl bg-white p-3 text-right shadow-sm">
                          <span className="block font-bold text-navy">{f.name}</span>
                          {f.address && <span className="block text-xs text-gray-500">{f.address}</span>}
                          {f.snippets?.[0] && <span className="block text-xs text-gray-600">{f.snippets[0].label && `${f.snippets[0].label}: `}{f.snippets[0].text}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {isPersonKind && personResults.length > 0 && (
                  <ul className="mt-2 space-y-2">
                    {personResults.map((r) => (
                      <li key={r.p.id}>
                        <button type="button" onClick={() => pickPerson(r)} className="flex w-full items-center justify-between gap-2 rounded-xl bg-white p-3 text-right shadow-sm">
                          <span className="min-w-0">
                            <span className="block truncate font-bold text-navy">{r.p.full_name}</span>
                            <span className="block truncate text-xs text-gray-500">{r.address || 'بدون عنوان'}</span>
                          </span>
                          {kind === 'confession' && r.conf && <span className="shrink-0 rounded-full bg-green-50 px-2 py-0.5 text-xs font-bold text-green-700">في سجل الاعتراف</span>}
                          {kind === 'communion' && r.state === 'active' && <span className="shrink-0 rounded-full bg-green-50 px-2 py-0.5 text-xs font-bold text-green-700">في المتناولين</span>}
                          {kind === 'communion' && r.state === 'archived' && <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-bold text-gray-500">مؤرشف</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {q.trim().length >= 2 && ((kind === 'visit' && familyResults.length === 0) || (isPersonKind && personResults.length === 0)) && (
                  <p className="mt-2 text-sm text-gray-500">لا توجد نتائج</p>
                )}
              </>
            )}
          </section>
        )}

        <Field label="ملاحظة (اختياري)">
          <textarea rows={3} value={get('note')} onChange={set('note')} placeholder="أضف تفاصيل للموعد" className={inputClass} />
        </Field>

        <ErrorText message={error} />

        <div className="grid grid-cols-2 gap-3">
          <button type="button" disabled={saving} onClick={() => save(false)} className="rounded-xl bg-maroon p-4 font-bold text-white disabled:opacity-60">{saving ? 'جارٍ الحفظ…' : 'حفظ وإغلاق'}</button>
          {!editing && (
            <button type="button" disabled={saving} onClick={() => save(true)} className="rounded-xl border-2 border-navy bg-white p-4 font-bold text-navy disabled:opacity-60">حفظ وإضافة موعد آخر</button>
          )}
        </div>
        {editing && (
          <button type="button" onClick={remove} className="flex w-full items-center justify-center gap-2 pt-4 text-red-600 underline"><Trash2 className="h-5 w-5" />حذف الموعد</button>
        )}
      </main>

      {confirm && kind === 'communion' && (
        <BottomSheet title="إضافة إلى المتناولين؟" onClose={() => setConfirm(null)}>
          {(close) => (
            <div className="space-y-3 pb-2">
              <p className="text-navy">
                <span className="font-bold">{confirm.p.full_name}</span>{' '}
                {confirm.state === 'archived' ? 'في قائمة المؤرشفين.' : 'غير موجود في قائمة المتناولين.'}
                {' '}هل تريد {confirm.state === 'archived' ? 'إعادته إلى' : 'إضافته إلى'} قائمة المتناولين مع هذا الموعد؟
              </p>
              <button type="button" onClick={() => { put({ personId: confirm.p.id, addToList: true }); close(); }} className="flex w-full items-center justify-center gap-2 rounded-xl bg-maroon p-4 font-bold text-white"><Check className="h-5 w-5" />نعم، أضفه للمتناولين</button>
            </div>
          )}
        </BottomSheet>
      )}
      {confirm && kind === 'confession' && (
        <BottomSheet title="إضافة إلى سجل الاعتراف؟" onClose={() => { setConfirm(null); setPriestPick(''); }}>
          {(close) => (
            <div className="space-y-3 pb-2">
              <p className="text-navy">
                <span className="font-bold">{confirm.p.full_name}</span> غير موجود في سجل الاعتراف. اختر أب الاعتراف لإضافته مع هذا الموعد.
              </p>
              <select value={priestPick} onChange={(e) => setPriestPick(e.target.value)} aria-label="أب الاعتراف" className={inputClass}>
                <option value="">اختر أب الاعتراف</option>
                {priests.map((pr) => <option key={pr.id} value={pr.id}>{pr.label}</option>)}
              </select>
              <button type="button" disabled={!priestPick} onClick={() => { put({ personId: confirm.p.id, addPriestId: priestPick }); setPriestPick(''); close(); }} className="flex w-full items-center justify-center gap-2 rounded-xl bg-maroon p-4 font-bold text-white disabled:opacity-40"><Check className="h-5 w-5" />نعم، أضفه لسجل الاعتراف</button>
            </div>
          )}
        </BottomSheet>
      )}
    </div>
  );
}
