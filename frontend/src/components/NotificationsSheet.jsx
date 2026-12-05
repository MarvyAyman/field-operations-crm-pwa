import { useEffect, useRef } from 'react';
import { Bell, Phone } from 'lucide-react';
import BottomSheet from './BottomSheet.jsx';
import { OUTCOMES } from '../desk/outcomes.js';

const dayLabel = (date) => new Date(`${date}T12:00:00`).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });

// Admin: the call center's daily reports.  Everyone else: nothing yet.
export default function NotificationsSheet({ onClose, isAdmin, notifications }) {
  const { items, error, isNew, markSeen } = notifications;

  // opening the list reads it (the dots stay visible while it is open, they go when it is closed)
  const markRef = useRef(markSeen);
  useEffect(() => { markRef.current = markSeen; });
  useEffect(() => () => { if (isAdmin) markRef.current(); }, [isAdmin]);

  return (
    <BottomSheet title="الإشعارات" onClose={onClose}>
      {!isAdmin || (items.length === 0 && !error) ? (
        <div className="flex flex-col items-center gap-2 py-6 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gold/20 text-maroon"><Bell className="w-7 h-7" /></span>
          <p className="font-bold text-navy">{isAdmin ? 'لا توجد تقارير بعد' : 'لا توجد إشعارات'}</p>
          <p className="text-sm text-gray-500">{isAdmin ? 'تظهر هنا تقارير الاتصال اليومية.' : 'هنا هتوصلك إشعارات الخدمة.'}</p>
        </div>
      ) : (
        <ul className="space-y-3 pb-2">
          {error && <li className="text-sm text-gray-500 text-center">تعذّر تحديث التقارير (لا يوجد اتصال)</li>}
          {items.map((r) => (
            <li key={`${r.date}|${r.caller_id}`} className="rounded-xl bg-white shadow-sm p-3 border border-gray-100">
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-maroon" />
                <span className="font-bold text-navy">{r.caller_name || 'موظف الاتصال'}</span>
                {isNew(r) && <span className="rounded-full bg-maroon px-2 py-0.5 text-xs font-bold text-white">جديد</span>}
                <span className="mr-auto text-xs text-gray-500">{dayLabel(r.date)}</span>
              </div>
              <p className="mt-2 text-sm text-gray-700">
                {OUTCOMES.map((o) => `${o.label}: ${r[o.key]}`).join(' — ')}
              </p>
              <p className="mt-1 text-xs text-gray-500">إجمالي {r.total} اتصال — {r.families} أسرة</p>
            </li>
          ))}
        </ul>
      )}
    </BottomSheet>
  );
}
