import InstallBanner from '../components/InstallBanner.jsx';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Bell, RefreshCw, AlertTriangle, BarChart3, ChevronLeft, PlusCircle } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { discardFailed } from '../db';
import { useTables, useOutboxCounts, areaLabel } from '../data.js';
import { ListLink } from '../components/ui.jsx';
import { openGlobalSearch } from '../searchIndex.js';
import PriestAvatar from '../components/PriestAvatar.jsx';
import { useBranding, logoFallback } from '../branding.js';
import AccountSheet from '../components/AccountSheet.jsx';
import NotificationsSheet from '../components/NotificationsSheet.jsx';
import { useCallNotifications } from '../notifications.js';

export default function Home() {
  const { user, logout, runSync, syncing, syncError } = useAuth();
  const brand = useBranding();
  const { data, loading } = useTables(['areas', 'streets', 'buildings', 'families']);
  const counts = useOutboxCounts();
  const [sheet, setSheet] = useState(null); // 'account' | 'notifications' | null
  const isAdmin = user?.role === 'admin';
  const notifications = useCallNotifications(isAdmin);

  // families per area  (family -> building -> street -> area)
  const areas = useMemo(() => {
    const streetArea = new Map(data.streets.map((s) => [s.id, s.area_id]));
    const buildingArea = new Map(data.buildings.map((b) => [b.id, streetArea.get(b.street_id)]));
    const perArea = new Map();
    for (const f of data.families) {
      const areaId = buildingArea.get(f.building_id);
      if (areaId) perArea.set(areaId, (perArea.get(areaId) || 0) + 1);
    }
    return [...data.areas]
      .sort((a, b) => (a.area_no || a.name || '').localeCompare(b.area_no || b.name || '', 'ar', { numeric: true }))
      .map((a) => ({ ...a, familyCount: perArea.get(a.id) || 0 }));
  }, [data]);
  const ownAreas = useMemo(() => areas.filter((a) => a.kind !== 'other_church'), [areas]);
  const otherChurches = useMemo(() => areas.filter((a) => a.kind === 'other_church'), [areas]);

  const handleLogout = () => {
    // logging out wipes this device, so warn if something was not sent yet
    const unsent = counts.pending + counts.failed;
    if (unsent > 0) {
      const ok = window.confirm(
        `يوجد ${unsent} تعديل لم يتم إرساله للخادم بعد. إذا سجلت الخروج الآن سيضيع. هل تريد الخروج؟`
      );
      if (!ok) return;
    }
    logout();
  };

  const handleDiscard = async () => {
    if (!window.confirm('سيتم تجاهل التعديلات المرفوضة وإعادة تحميل البيانات من الخادم. متابعة؟')) return;
    await discardFailed();
    runSync({ pull: true });
  };

  return (
    <div className="pb-32">
      {/* Header */}
      <header className="bg-navy text-white p-6 rounded-b-3xl relative overflow-hidden text-center shadow-md">
        <button
          type="button"
          onClick={() => setSheet('account')}
          className="absolute left-4 top-4 rounded-full ring-2 ring-gold/70"
          aria-label="الحساب"
        >
          <PriestAvatar size={44} />
        </button>
        <button
          type="button"
          onClick={() => setSheet('notifications')}
          className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/10"
          aria-label="الإشعارات"
        >
          <Bell className="w-5 h-5" />
          {notifications.unseen > 0 && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-red-500 ring-2 ring-navy" aria-label={`${notifications.unseen} جديد`} />}
        </button>

        <div className="mb-2">
          <img
            src={brand.logo}
            onError={logoFallback}
            alt={brand.name}
            width={48}
            height={48}
            className="mx-auto block object-contain"
          />
        </div>
        <h1 className="text-2xl font-bold">{brand.name}</h1>
        <div className="mt-4 relative max-w-md mx-auto">
          <button
            type="button"
            onClick={openGlobalSearch}
            className="w-full p-3 pr-10 rounded-xl text-gray-500 bg-white text-right"
          >
            ابحث في كل شيء: اسم، شارع، مبنى، تليفون، ملاحظة
          </button>
          <Search className="absolute right-3 top-3 text-gray-400 w-5 h-5 pointer-events-none" />
        </div>
        {syncing && (
          <p className="mt-3 text-sm flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin" /> جاري المزامنة...
          </p>
        )}
      </header>

      <div className="p-4 mt-4">
        <InstallBanner className="mb-4" />
        {counts.pending > 0 && (
          <p className="mb-4 p-3 rounded-lg bg-gold/20 text-navy font-bold text-center">
            {counts.pending} تعديل محفوظ على الجهاز بانتظار الإرسال
          </p>
        )}
        {counts.failed > 0 && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 font-bold text-center">
            <p className="flex items-center justify-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              {counts.failed} تعديل رفضه الخادم
            </p>
            <button type="button" onClick={handleDiscard} className="mt-2 underline">
              تجاهل وإعادة التحميل من الخادم
            </button>
          </div>
        )}

        {(
          // ---------- regions ----------
          <>
            <div className="mb-6 flex items-center justify-between gap-3">
              <span className="text-sm text-gray-600">لم تجد الأسرة؟</span>
              <Link to="/family/add" className="flex items-center gap-2 rounded-xl border-2 border-maroon px-4 py-2.5 font-bold text-maroon">
                <PlusCircle className="w-5 h-5" /> تسجيل أسرة جديدة
              </Link>
            </div>
            <h2 className="text-xl font-bold text-navy mb-1">اختيار المنطقة</h2>
            <p className="text-sm text-gray-500 mb-5">اختر منطقة لعرض الأسر.</p>

            <div className="space-y-4">
              {loading || ownAreas.length === 0 ? (
                <p className="text-center text-gray-500">
                  {syncing
                    ? 'جاري تحميل البيانات...'
                    : syncError
                      ? 'تعذّرت المزامنة. سنحاول مرة أخرى عند توفر الاتصال.'
                      : loading
                        ? 'جاري التحميل...'
                        : 'لا توجد مناطق مسجلة حتى الآن.'}
                </p>
              ) : (
                ownAreas.map((area, index) => (
                  <ListLink key={area.id} to={`/area/${area.id}`} highlight={index === 0}>
                    <span>
                      <span className="text-2xl font-bold block">{areaLabel(area)}</span>
                      <span className="text-sm opacity-80">{area.familyCount} أسرة</span>
                    </span>
                    <span className="text-3xl">📍</span>
                  </ListLink>
                ))
              )}
            </div>

            {!loading && ownAreas.length > 0 && (
              <Link to="/dashboard" className="mt-6 flex items-center gap-3 rounded-2xl border border-gold/50 bg-white p-4 text-navy shadow-sm">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold/20 text-maroon"><BarChart3 className="w-6 h-6" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">ملخص الخدمة</span>
                  <span className="block text-sm text-gray-500">إحصائيات الأسر وأب الاعتراف</span>
                </span>
                <ChevronLeft className="w-5 h-5 text-gray-400" />
              </Link>
            )}

            {otherChurches.length > 0 && (
              <div className="mt-10">
                <h2 className="text-xl font-bold text-navy text-center mb-2">كنائس أخرى</h2>
                <p className="text-sm text-gray-500 text-center mb-4">الكنائس التي انتقلت إليها بعض الأسر</p>
                <div className="space-y-3">
                  {otherChurches.map((c) => (
                    <ListLink key={c.id} to={`/area/${c.id}`}>
                      <span>
                        <span className="text-xl font-bold block">⛪ {areaLabel(c)}</span>
                        <span className="text-sm text-gray-500">{c.familyCount} أسرة</span>
                      </span>
                    </ListLink>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
      {sheet === 'account' && <AccountSheet onClose={() => setSheet(null)} onLogout={handleLogout} />}
      {sheet === 'notifications' && <NotificationsSheet onClose={() => setSheet(null)} isAdmin={isAdmin} notifications={notifications} />}
    </div>
  );
}
