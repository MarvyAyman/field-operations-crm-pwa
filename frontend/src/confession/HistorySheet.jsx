import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import BottomSheet from '../components/BottomSheet.jsx';
import { fmtDate } from './confessors.js';

// "سجل الاعترافات": the last 3 of one person + a way to the full record
export default function HistorySheet({ person, priestName, onClose }) {
  const navigate = useNavigate();
  return (
    <BottomSheet title="سجل الاعترافات" onClose={onClose}>
      <div className="space-y-4 pb-2">
        <div className="bg-white rounded-xl border border-gold/30 p-4 flex items-start justify-between gap-3">
          <div>
            <p className="font-bold text-navy text-lg">{person.name}</p>
            <p className="text-sm text-gray-500">{person.familyName}</p>
          </div>
          <span className="rounded-full bg-gold/20 text-maroon text-sm font-bold px-3 py-1 whitespace-nowrap">{person.events.length} اعترافات</span>
        </div>
        {person.events.length === 0 ? (
          <p className="text-center text-gray-500 py-4">لا توجد اعترافات مسجلة</p>
        ) : (
          <>
            <p className="text-sm text-gray-500">آخر {Math.min(3, person.events.length)} اعترافات</p>
            <ul className="divide-y">
              {person.events.slice(0, 3).map((e) => (
                <li key={e.id} className="py-3 flex items-center justify-between">
                  <span className="font-bold text-navy">{fmtDate(e.event_on)}</span>
                  <span className="text-sm text-gray-500">{priestName(e.confessor_id) || '—'}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <button type="button" onClick={() => navigate(`/my-children/${person.id}`)} className="w-full bg-maroon text-white font-bold p-3.5 rounded-xl flex items-center justify-center gap-2">
          <ArrowLeft className="w-5 h-5" /> عرض السجل الكامل
        </button>
      </div>
    </BottomSheet>
  );
}
