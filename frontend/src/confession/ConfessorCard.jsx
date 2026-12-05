import { memo } from 'react';
import { Phone, Plus, ScrollText } from 'lucide-react';
import { PendingBadge } from '../components/ui.jsx';
import { fmtDate, countIn, NOT_SET } from './confessors.js';

// One confessor of the follow-up list
function ConfessorCard({ row, range, onRecord, onHistory }) {
  const a = row.address;
  const where = [a.area, a.street, a.house && `مبنى ${a.house}`, a.direction, a.floor && `الدور ${a.floor}`, a.apartment && `شقة ${a.apartment}`].filter(Boolean).join(' › ');
  const count = countIn(row, range);
  return (
    <li className="bg-white rounded-2xl shadow-sm border border-gold/20 p-4 space-y-3 cursor-pointer" onClick={() => onHistory(row)}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-extrabold text-navy text-lg">{row.name}</h3>
            {row.pending && <PendingBadge row={{ _pending: true }} />}
          </div>
          <p className="text-sm text-gray-500">{row.priestName}</p>
          <p className="text-sm text-gray-600 mt-1 break-words">{where || 'بدون عنوان'}</p>
          {a.buildingNotes && <p className="text-xs text-gray-500 mt-0.5 break-words">عن العمارة: {a.buildingNotes}</p>}
          {row.phone && (
            <a href={`tel:${row.phone}`} onClick={(e) => e.stopPropagation()} className="mt-1 inline-flex items-center gap-1.5 text-maroon text-sm font-bold" dir="ltr">
              <Phone className="w-4 h-4" /> {row.phone}
            </a>
          )}
        </div>
        <div className="shrink-0 border-r pr-3 mr-1 text-center min-w-[6.5rem]">
          <p className="text-xs text-gray-500">آخر اعتراف</p>
          <p className={`font-extrabold min-h-[1.75rem] ${row.last ? 'text-navy' : 'text-gray-400 text-sm'}`}>{row.last ? fmtDate(row.last) : NOT_SET}</p>
          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-1 text-xs font-bold text-maroon">
            <ScrollText className="w-3.5 h-3.5" /> {count} في الفترة
          </span>
        </div>
      </div>
      <button type="button" onClick={(e) => { e.stopPropagation(); onRecord(row); }} className="w-full bg-maroon text-white font-bold p-3 rounded-xl flex items-center justify-center gap-2">
        <Plus className="w-5 h-5 text-gold" /> تسجيل اعتراف
      </button>
    </li>
  );
}

export default memo(ConfessorCard);
