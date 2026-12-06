import { useState } from 'react';
import { CheckCircle2, Pencil, Trash2, Archive } from 'lucide-react';
import BottomSheet from '../components/BottomSheet.jsx';
import { PendingBadge } from '../components/ui.jsx';
import { useAuth } from '../auth.jsx';
import { deleteRow } from '../db';
import { KIND, fmtDate } from '../confession/confessors.js';
import RecordSheet from '../confession/RecordSheet.jsx';

// All the communions of one person. Your own entries can be edited or deleted; from here you can also record or archive.
export default function HistorySheet({ row, onArchive, onClose }) {
  const { user, runSync } = useAuth();
  const [sheet, setSheet] = useState(null);   // { event? }
  const mine = (e) => !!e._pending || (!!user?.id && e.created_by === user.id);
  const nameOf = (e) => e.created_by_name || (mine(e) ? user?.name : '') || '';
  const remove = async (e) => {
    if (!window.confirm('حذف هذه المناولة؟')) return;
    await deleteRow('person_events', e.id);
    runSync();
  };

  return (
    <BottomSheet title="سجل المناولة" onClose={onClose}>
      {(close) => (
        <div className="space-y-4 pb-2">
          <div className="bg-white rounded-xl border border-gold/30 p-4 flex items-start justify-between gap-3">
            <div>
              <p className="font-bold text-navy text-lg">{row.name}</p>
              {row.where && <p className="text-sm text-gray-500">{row.where}</p>}
            </div>
            <span className="rounded-full bg-gold/20 text-maroon text-sm font-bold px-3 py-1 whitespace-nowrap">{row.events.length} مناولة</span>
          </div>

          {row.events.length === 0 ? (
            <p className="text-center text-gray-500 py-4">لا توجد مناولات مسجلة</p>
          ) : (
            <ul className="divide-y max-h-[40vh] overflow-y-auto">
              {row.events.map((e) => (
                <li key={e.id} className="py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold text-navy flex items-center gap-2">{fmtDate(e.event_on)} {e._pending && <PendingBadge row={e} />}</p>
                    {nameOf(e) && <p className="text-xs text-gray-500">سجّلها {nameOf(e)}</p>}
                    {e.notes && <p className="text-sm text-gray-700 whitespace-pre-line mt-0.5">{e.notes}</p>}
                  </div>
                  {mine(e) && (
                    <>
                      <button type="button" aria-label="تعديل" onClick={() => setSheet({ event: e })} className="p-2 text-navy"><Pencil className="w-5 h-5" /></button>
                      <button type="button" aria-label="حذف" onClick={() => remove(e)} className="p-2 text-red-600"><Trash2 className="w-5 h-5" /></button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}

          {!row.archived && (
            <div className="flex gap-2">
              <button type="button" onClick={() => setSheet({})} className="flex-1 bg-maroon text-white font-bold p-3.5 rounded-xl flex items-center justify-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-gold" /> تسجيل مناولة
              </button>
              <button type="button" onClick={() => { close(); setTimeout(() => onArchive(row), 260); }} className="rounded-xl border border-navy/30 px-4 font-bold text-navy flex items-center gap-2">
                <Archive className="w-5 h-5" /> أرشفة
              </button>
            </div>
          )}
          {sheet && <RecordSheet person={row} kind={KIND.communion} event={sheet.event} onClose={() => setSheet(null)} />}
        </div>
      )}
    </BottomSheet>
  );
}
