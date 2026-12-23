import { useEffect, useRef } from 'react';
import { ArrowLeftRight, Bell, PhoneCall, Phone, Trash2 } from 'lucide-react';
import BottomSheet from './BottomSheet.jsx';
import { OUTCOMES } from '../desk/outcomes.js';

const KINDS = { family: 'أسرة', building: 'مبنى', street: 'شارع', area: 'منطقة', person: 'فرد' };
const PLURAL = { family: 'أسر', building: 'مباني', street: 'شوارع', area: 'مناطق', person: 'أفراد' };
const timeLabel = (iso) => new Date(iso).toLocaleString('ar-EG', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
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
          <p className="font-bold text-navy">{isAdmin ? 'لا توجد إشعارات بعد' : 'لا توجد إشعارات'}</p>
          <p className="text-sm text-gray-500">{isAdmin ? 'تظهر هنا تقارير الاتصال اليومية وعمليات النقل والحذف. اختر ما يصلك من «حسابي».' : 'هنا هتوصلك إشعارات الخدمة.'}</p>
        </div>
      ) : (
        <ul className="space-y-3 pb-2">
          {error && <li className="text-sm text-gray-500 text-center">تعذّر تحديث بعض الإشعارات (لا يوجد اتصال)</li>}
          {items.map((r) => (r.type === 'activity' ? <ActivityCard key={r.key} r={r} isNew={isNew(r)} /> : (
            <li key={r.key} className="rounded-xl bg-white shadow-sm p-3 border border-gray-100">
              <div className="flex items-center gap-2">
                {r.type === 'notice' ? <PhoneCall className="w-4 h-4 text-maroon" /> : <Phone className="w-4 h-4 text-maroon" />}
                <span className="font-bold text-navy">{r.caller_name || 'موظف الاتصال'}</span>
                {isNew(r) && <span className="rounded-full bg-maroon px-2 py-0.5 text-xs font-bold text-white">جديد</span>}
                <span className="mr-auto text-xs text-gray-500">{dayLabel(r.date)}</span>
              </div>
              {r.type === 'notice' ? (
                <>
                  <p className="mt-1 text-xs font-bold text-gray-500">افتقاد الأسر — إبلاغ الأسر بالزيارة</p>
                  <p className="mt-1 text-sm text-gray-700">{`تم إبلاغهم: ${r.informed} — مشغول: ${r.busy} — لا يوجد رد: ${r.no_answer}`}</p>
                </>
              ) : (
                <p className="mt-2 text-sm text-gray-700">
                  {OUTCOMES.map((o) => `${o.label}: ${r[o.key] ?? 0}`).join(' — ')}
                </p>
              )}
              <p className="mt-1 text-xs text-gray-500">إجمالي {r.total} اتصال — {r.families} أسرة</p>
            </li>
          )))}
        </ul>
      )}
    </BottomSheet>
  );
}

// who moved / deleted what: «مينا نقل ٣ أسر إلى …» — a bulk change is one card
function ActivityCard({ r, isNew }) {
  const moved = r.action === 'moved';
  const one = r.labels[0] || '';
  const named = r.kind === 'building' || r.kind === 'area' || one.startsWith(KINDS[r.kind]) ? one : `${KINDS[r.kind]} ${one}`.trim();
  const what = r.count > 1 ? `${r.count} من ${PLURAL[r.kind]}` : named;
  const rest = r.count > 1 ? r.labels.slice(0, 3).join('، ') + (r.count > 3 ? '…' : '') : '';
  return (
    <li className="rounded-xl bg-white shadow-sm p-3 border border-gray-100">
      <div className="flex items-center gap-2">
        {moved ? <ArrowLeftRight className="w-4 h-4 text-maroon" /> : <Trash2 className="w-4 h-4 text-red-600" />}
        <span className="font-bold text-navy">{r.actor_name}</span>
        {isNew && <span className="rounded-full bg-maroon px-2 py-0.5 text-xs font-bold text-white">جديد</span>}
        <span className="mr-auto text-xs text-gray-500">{timeLabel(r.at)}</span>
      </div>
      <p className="mt-2 text-sm text-gray-700">
        {moved ? 'نقل' : 'حذف'} {what}{moved && r.detail ? ` إلى ${r.detail}` : ''}{!moved && r.detail ? ` (من ${r.detail})` : ''}
      </p>
      {rest && <p className="mt-1 text-xs text-gray-500">{rest}</p>}
      {moved && r.source && <p className="mt-1 text-xs text-gray-500">كانت في: {r.source}</p>}
    </li>
  );
}
