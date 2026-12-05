import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Pencil, Phone, Trash2 } from 'lucide-react';
import { PageHeader, Loading, NotFound, PendingBadge } from '../components/ui.jsx';
import { useAuth } from '../auth.jsx';
import { deleteRow } from '../db';
import { useTables, lookupLabel } from '../data.js';
import { buildConfessors, priestsOf, fmtDate } from '../confession/confessors.js';
import RecordSheet from '../confession/RecordSheet.jsx';

const TABLES = ['lookup_values', 'areas', 'streets', 'buildings', 'families', 'people', 'person_events'];

// All the confessions of one person (newest first). Your own entries can be edited or deleted.
export default function ConfessionHistory() {
  const { personId } = useParams();
  const { user, runSync } = useAuth();
  const { data, loading } = useTables(TABLES);
  const [editing, setEditing] = useState(null);
  const row = useMemo(() => buildConfessors(data).find((r) => r.id === personId), [data, personId]);

  if (loading) return <Loading />;
  if (!row) return <NotFound back="/my-children" />;

  const priests = priestsOf(data.lookup_values);
  const priestName = (id) => { const l = data.lookup_values.find((x) => x.id === id); return l ? lookupLabel(l) : ''; };
  const mine = (e) => !!e._pending || (!!user?.id && e.created_by === user.id);
  const remove = async (e) => {
    if (!window.confirm('حذف هذا الاعتراف؟')) return;
    await deleteRow('person_events', e.id);
    runSync();
  };

  return (
    <div className="pb-32">
      <PageHeader title="سجل الاعترافات" subtitle={`${row.name} · سجل كامل`} back="/my-children" />
      <div className="p-4 space-y-4">
        <div className="bg-white rounded-2xl border border-gold/30 p-4 space-y-2">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-xl font-extrabold text-navy">{row.name}</h2>
            <span className="rounded-full bg-gold/20 text-maroon text-sm font-bold px-3 py-1 whitespace-nowrap">{row.events.length} اعترافات</span>
          </div>
          <p className="text-sm text-gray-500">{row.priestName}</p>
          {row.phone && <a href={`tel:${row.phone}`} className="inline-flex items-center gap-2 text-maroon font-bold" dir="ltr"><Phone className="w-4 h-4" /> {row.phone}</a>}
        </div>

        <h3 className="font-extrabold text-navy">كل الاعترافات <span className="text-xs font-normal text-gray-500">الأحدث أولًا</span></h3>
        {row.events.length === 0 && <p className="text-center text-gray-500 py-8">لا توجد اعترافات مسجلة</p>}
        <ul className="space-y-3">
          {row.events.map((e) => (
            <li key={e.id} className="bg-white rounded-xl border border-gold/20 p-3 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="font-extrabold text-navy flex items-center gap-2">{fmtDate(e.event_on)} {e._pending && <PendingBadge row={e} />}</p>
                <p className="text-sm text-gray-500">{priestName(e.confessor_id) || '—'}</p>
                {e.notes && <p className="text-sm text-gray-700 whitespace-pre-line mt-1">{e.notes}</p>}
              </div>
              {mine(e) && (
                <>
                  <button type="button" aria-label="تعديل" onClick={() => setEditing(e)} className="p-2 text-navy"><Pencil className="w-5 h-5" /></button>
                  <button type="button" aria-label="حذف" onClick={() => remove(e)} className="p-2 text-red-600"><Trash2 className="w-5 h-5" /></button>
                </>
              )}
            </li>
          ))}
        </ul>
      </div>
      {editing && <RecordSheet person={row} priests={priests} event={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
