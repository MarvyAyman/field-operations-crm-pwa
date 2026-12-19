import { memo } from 'react';
import { Pencil, Phone, Plus, ScrollText } from 'lucide-react';
import { PendingBadge } from '../components/ui.jsx';
import { fmtDate, countIn, NOT_SET } from './confessors.js';

// One confessor of the follow-up list
function ConfessorCard({ row, range, onRecord, onHistory, onEdit }) {
  const a = row.address;
  const where = a.free || [a.area, a.street, a.house && `مبنى ${a.house}`, a.direction, a.floor && `الدور ${a.floor}`, a.apartment && `شقة ${a.apartment}`].filter(Boolean).join(' › ');
  const count = countIn(row, range);
  return (
    <li className="bg-white rounded-2xl shadow-sm border border-gold/20 p-4 space-y-3 cursor-pointer" onClick={() => onHistory(row)}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-extrabold text-navy text-lg">{row.name}</h3>
            {row.pending && <PendingBadge row={{ _pending: true }} />}
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={(e) => { e.stopPropagation(); onEdit(row); }} className="text-sm text-gray-500">{row.priestName}</button>
            <button type="button" onClick={(e) => { e.stopPropagation(); onEdit(row); }} aria-label={`تعديل بيانات ${row.name}`} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-gray-200 text-navy">
              <Pencil className="h-4 w-4" />
            </button>
          </div>
          <p className="text-sm text-gray-600 mt-1 break-words">{where || 'بدون عنوان'}</p>
          {a.buildingNotes && <p className="text-xs text-gray-500 mt-0.5 break-words">عن العمارة: {a.buildingNotes}</p>}
        </div>
        <div className="shrink-0 border-r pr-3 mr-1 text-center min-w-[6.5rem]">
          <p className="text-xs text-gray-500">آخر اعتراف</p>
          <p className={`font-extrabold min-h-[1.75rem] ${row.last ? 'text-navy' : 'text-gray-400 text-sm'}`}>{row.last ? fmtDate(row.last) : NOT_SET}</p>
          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-1 text-xs font-bold text-maroon">
            <ScrollText className="w-3.5 h-3.5" /> {count} في الفترة
          </span>
        </div>
      </div>
      <div className="flex items-center justify-start gap-3">
        {row.phone ? (
          <a href={`tel:${row.phone}`} onClick={(e) => e.stopPropagation()} className="flex min-w-0 items-center gap-1.5 text-maroon text-sm font-bold" dir="ltr">
            <Phone className="w-4 h-4 shrink-0" /> <span className="truncate">{row.phone}</span>
          </a>
        ) : <span className="text-sm text-gray-400">لا يوجد رقم</span>}
        <button type="button" onClick={(e) => { e.stopPropagation(); onRecord(row); }} className="flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-maroon px-4 text-sm font-bold text-white">
          <Plus className="w-4 h-4 text-gold" /> تسجيل اعتراف
        </button>
      </div>
    </li>
  );
}

export default memo(ConfessorCard);
