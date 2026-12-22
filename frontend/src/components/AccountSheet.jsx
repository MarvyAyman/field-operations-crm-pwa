import { useState } from 'react';
import { ArrowLeftRight, Bell, CalendarCheck, LogOut, Minus, PhoneCall, Plus, ShieldAlert } from 'lucide-react';
import { useNotificationPrefs } from '../notifications.js';
import { isAutoOn, setAutoOn } from '../agenda/autoRecord.js';
import BottomSheet from './BottomSheet.jsx';
import PriestAvatar from './PriestAvatar.jsx';
import { useAuth } from '../auth.jsx';
import { FONT_LEVELS, getFontLevel, setFontLevel } from '../fontSize.js';

// The account menu: who is signed in, text size, sign out
export default function AccountSheet({ onClose, onLogout }) {
  const { user, setDeleteMode } = useAuth();
  const [busy, setBusy] = useState(false);
  const [auto, setAuto] = useState(isAutoOn);
  const toggleDelete = async () => { setBusy(true); try { await setDeleteMode(!user.delete_mode); } catch { window.alert('تعذّر تغيير الإعداد. تأكد من اتصالك بالإنترنت.'); } setBusy(false); };
  const [prefs, setPref] = useNotificationPrefs();
  const [level, setLevel] = useState(getFontLevel);
  const change = (d) => setLevel(setFontLevel(level + d));

  return (
    <BottomSheet title="حسابي" onClose={onClose}>
      {(close) => (
        <div className="space-y-5 pb-2 text-right">
          <div className="flex items-center gap-3">
            <PriestAvatar size={64} />
            <div className="min-w-0">
              <p className="truncate text-lg font-bold text-navy">{user?.name || 'الحساب'}</p>
              <p className="truncate text-sm text-gray-500" dir="ltr" style={{ textAlign: 'right' }}>{user?.email}</p>
            </div>
          </div>

          <div>
            <p className="mb-2 font-bold text-navy">حجم الخط</p>
            <div className="flex items-center gap-3 rounded-2xl bg-gray-50 p-3">
              <button type="button" onClick={() => change(1)} disabled={level === FONT_LEVELS.length - 1} aria-label="تكبير الخط" className="flex h-11 w-11 items-center justify-center rounded-xl bg-white shadow-sm disabled:opacity-40"><Plus className="w-5 h-5" /></button>
              <div className="flex-1 text-center">
                <p className="font-bold text-maroon">{FONT_LEVELS[level].label}</p>
                <p className="text-sm text-gray-500">هذا شكل الكلام في التطبيق</p>
              </div>
              <button type="button" onClick={() => change(-1)} disabled={level === 0} aria-label="تصغير الخط" className="flex h-11 w-11 items-center justify-center rounded-xl bg-white shadow-sm disabled:opacity-40"><Minus className="w-5 h-5" /></button>
            </div>
          </div>

          <button
            type="button" role="switch" aria-checked={auto} onClick={() => { setAutoOn(!auto); setAuto(!auto); }}
            className={`flex w-full items-center gap-3 rounded-2xl p-3 text-right ${auto ? 'bg-gold/15 ring-1 ring-gold/50' : 'bg-gray-50'}`}
          >
            <CalendarCheck className={`h-6 w-6 shrink-0 ${auto ? 'text-maroon' : 'text-gray-400'}`} />
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-navy">تسجيل المواعيد تلقائيًا</span>
              <span className="block text-sm text-gray-500">{auto ? 'تُسجَّل المناولة والاعتراف والاجتماع عند حلول موعدها (ما عدا تسجيل الزيارة)' : 'متوقف: سجّل بنفسك من «مواعيدي»'}</span>
            </span>
            <span className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${auto ? 'bg-maroon' : 'bg-gray-300'}`}>
              <span className={`h-6 w-6 rounded-full bg-white shadow transition-transform ${auto ? '-translate-x-5' : ''}`} />
            </span>
          </button>

          {user?.role === 'admin' && (
            <div>
              <p className="mb-2 font-bold text-navy">الإشعارات</p>
              <div className="space-y-2">
                {[
                  ['summary', Bell, 'ملخص تحديث الأسر', 'تقرير يومي بنتائج اتصالات فريق الاتصال'],
                  ['notices', PhoneCall, 'الاشتراك في اتصالات افتقاد الأسر', 'تقرير يومي بمن تم إبلاغه بزيارة اليوم ومن لم يرد'],
                  ['activity', ArrowLeftRight, 'النقل والحذف', 'عند نقل أو حذف أسرة أو مبنى أو شارع'],
                ].map(([key, Icon, title, hint]) => (
                  <button
                    key={key} type="button" role="switch" aria-checked={prefs[key]} onClick={() => setPref(key, !prefs[key])}
                    className={`flex w-full items-center gap-3 rounded-2xl p-3 text-right ${prefs[key] ? 'bg-gold/15 ring-1 ring-gold/50' : 'bg-gray-50'}`}
                  >
                    <Icon className={`h-6 w-6 shrink-0 ${prefs[key] ? 'text-maroon' : 'text-gray-400'}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold text-navy">{title}</span>
                      <span className="block text-sm text-gray-500">{hint}</span>
                    </span>
                    <span className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${prefs[key] ? 'bg-maroon' : 'bg-gray-300'}`}>
                      <span className={`h-6 w-6 rounded-full bg-white shadow transition-transform ${prefs[key] ? '-translate-x-5' : ''}`} />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {user?.can_delete_locations && (
            <div>
              <p className="mb-2 font-bold text-navy">صلاحيات المسؤول</p>
              <button
                type="button" role="switch" aria-checked={!!user.delete_mode} disabled={busy} onClick={toggleDelete}
                className={`flex w-full items-center gap-3 rounded-2xl p-3 text-right ${user.delete_mode ? 'bg-red-50 ring-1 ring-red-200' : 'bg-gray-50'}`}
              >
                <ShieldAlert className={`h-6 w-6 shrink-0 ${user.delete_mode ? 'text-red-600' : 'text-gray-400'}`} />
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-navy">وضع حذف الشوارع والمباني</span>
                  <span className="block text-sm text-gray-500">{user.delete_mode ? 'مفعّل: يمكنك حذف شارع أو مبنى بكل ما فيه من أسر' : 'متوقف: لا يمكن حذف شارع أو مبنى به أسر'}</span>
                </span>
                <span className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${user.delete_mode ? 'bg-red-600' : 'bg-gray-300'}`}>
                  <span className={`h-6 w-6 rounded-full bg-white shadow transition-transform ${user.delete_mode ? '-translate-x-5' : ''}`} />
                </span>
              </button>
            </div>
          )}

          <button type="button" onClick={() => { close(); setTimeout(onLogout, 260); }} className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-50 p-4 font-bold text-red-600">
            <LogOut className="w-5 h-5" /> تسجيل الخروج
          </button>
        </div>
      )}
    </BottomSheet>
  );
}
