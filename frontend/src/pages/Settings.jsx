import { useState } from 'react';
import { ArrowLeftRight, Bell, CalendarCheck, Minus, PhoneCall, Plus, ShieldAlert } from 'lucide-react';
import { PageHeader } from '../components/ui.jsx';
import PriestAvatar from '../components/PriestAvatar.jsx';
import { useAuth } from '../auth.jsx';
import { useNotificationPrefs } from '../notifications.js';
import { isAutoOn, setAutoOn } from '../agenda/autoRecord.js';
import { FONT_LEVELS, getFontLevel, setFontLevel } from '../fontSize.js';

// A settings page (not a sheet): there are several groups, each option explains itself, and the page can be reached by link and scrolled.
// Every switch is a row — icon, title, one line of explanation, the switch at the far end — and changes at once (no «save» button).
function Group({ title, children }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-sm font-bold text-gray-500">{title}</h2>
      <div className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">{children}</div>
    </section>
  );
}

function SwitchRow({ icon: Icon, title, hint, on, onChange, disabled, danger }) {
  const track = on ? (danger ? 'bg-red-600' : 'bg-maroon') : 'bg-gray-300';
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)} className="flex w-full items-center gap-3 p-4 text-right disabled:opacity-60">
      <Icon className={`h-6 w-6 shrink-0 ${on ? (danger ? 'text-red-600' : 'text-maroon') : 'text-gray-400'}`} />
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-navy">{title}</span>
        <span className="block text-sm text-gray-500">{hint}</span>
      </span>
      <span className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${track}`}>
        <span className={`h-6 w-6 rounded-full bg-white shadow transition-transform ${on ? '-translate-x-5' : ''}`} />
      </span>
    </button>
  );
}

export default function Settings() {
  const { user, setDeleteMode } = useAuth();
  const [prefs, setPref] = useNotificationPrefs();
  const [auto, setAuto] = useState(isAutoOn);
  const [level, setLevel] = useState(getFontLevel);
  const [busy, setBusy] = useState(false);
  const change = (d) => setLevel(setFontLevel(level + d));
  const toggleDelete = async (on) => {
    setBusy(true);
    try { await setDeleteMode(on); } catch { window.alert('تعذّر تغيير الإعداد. تأكد من اتصالك بالإنترنت وحاول مرة أخرى.'); }
    setBusy(false);
  };

  return (
    <div className="pb-10">
      <PageHeader title="الإعدادات" back="/" />
      <main className="mx-auto max-w-2xl space-y-6 p-4">
        <section aria-label="الحساب" className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <PriestAvatar size={72} />
          <div className="min-w-0">
            <p className="truncate text-xl font-bold text-navy">{user?.name || 'الحساب'}</p>
            <p className="truncate text-sm text-gray-500" dir="ltr" style={{ textAlign: 'right' }}>{user?.email}</p>
          </div>
        </section>

        <Group title="العرض">
          <div className="flex items-center gap-3 p-4">
            <button type="button" onClick={() => change(1)} disabled={level === FONT_LEVELS.length - 1} aria-label="تكبير الخط" className="flex h-11 w-11 items-center justify-center rounded-xl bg-gray-100 text-navy disabled:opacity-40"><Plus className="h-5 w-5" /></button>
            <div className="flex-1 text-center">
              <p className="font-bold text-navy">حجم الخط: <span className="text-maroon">{FONT_LEVELS[level].label}</span></p>
              <p className="text-sm text-gray-500">هذا شكل الكلام في التطبيق</p>
            </div>
            <button type="button" onClick={() => change(-1)} disabled={level === 0} aria-label="تصغير الخط" className="flex h-11 w-11 items-center justify-center rounded-xl bg-gray-100 text-navy disabled:opacity-40"><Minus className="h-5 w-5" /></button>
          </div>
        </Group>

        <Group title="المواعيد">
          <SwitchRow
            icon={CalendarCheck} title="تسجيل المواعيد تلقائيًا" on={auto} onChange={(v) => { setAutoOn(v); setAuto(v); }}
            hint="المناولة والاعتراف تُسجَّلان عند حلول موعدهما، والاجتماع يُعلَّم منجزًا. الزيارة تسجّلها بنفسك."
          />
        </Group>

        {user?.role === 'admin' && (
          <Group title="الإشعارات">
            <SwitchRow icon={Bell} title="ملخص تحديث الأسر" hint="تقرير يومي بنتائج اتصالات فريق الاتصال" on={prefs.summary} onChange={(v) => setPref('summary', v)} />
            <SwitchRow icon={PhoneCall} title="اتصالات افتقاد الأسر" hint="تقرير يومي بمن تم إبلاغه بزيارة اليوم ومن لم يرد" on={prefs.notices} onChange={(v) => setPref('notices', v)} />
            <SwitchRow icon={ArrowLeftRight} title="النقل والحذف" hint="عند نقل أو حذف أسرة أو مبنى أو شارع" on={prefs.activity} onChange={(v) => setPref('activity', v)} />
            <p className="bg-gray-50 px-4 py-2 text-xs text-gray-500">تظهر الإشعارات في الجرس بالصفحة الرئيسية، وتُحفظ هذه الاختيارات على هذا الجهاز.</p>
          </Group>
        )}

        {user?.can_delete_locations && (
          <Group title="صلاحيات المسؤول">
            <SwitchRow
              icon={ShieldAlert} danger title="وضع حذف الشوارع والمباني" on={!!user.delete_mode} disabled={busy} onChange={toggleDelete}
              hint={user.delete_mode ? 'مفعّل: يمكنك حذف شارع أو مبنى بكل ما فيه من أسر' : 'متوقف: لا يمكن حذف شارع أو مبنى'}
            />
          </Group>
        )}
      </main>
    </div>
  );
}
