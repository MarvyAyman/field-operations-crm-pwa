import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useAuth } from '../auth.jsx';
import { entryFor, fetchReleases, markSeen, readSeen, shouldNotify } from '../releaseNotice.js';

// Tells the user when
//   - the app has been saved for offline use (first visit), and
//   - a new version of the app is ready — but ONLY if the update concerns this person's role
//     (public/releases.json says so: the admin's entry, the caller's entry...). For the others the new version
//     is applied quietly the next time the app is opened. Nothing is lost: the data lives in IndexedDB.
export default function UpdatePrompt() {
  const { user } = useAuth();
  const role = user?.role || 'admin';
  const [notice, setNotice] = useState(null);   // { version, note } when this role should be told

  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // look for a new version every hour while the app stays open
      if (registration) setInterval(() => registration.update().catch(() => {}), 60 * 60 * 1000);
    },
  });

  useEffect(() => {
    if (!offlineReady) return undefined;
    const t = setTimeout(() => setOfflineReady(false), 5000);
    return () => clearTimeout(t);
  }, [offlineReady, setOfflineReady]);

  // a new version is waiting: is it news for MY role?
  useEffect(() => {
    if (!needRefresh) return undefined;
    let alive = true;
    fetchReleases()
      .then((r) => {
        const entry = entryFor(r, role);
        if (alive && shouldNotify(entry, readSeen(role))) setNotice(entry);
        else if (alive) setNeedRefresh(false);     // not for me: it installs by itself at the next launch
      })
      .catch(() => { if (alive) setNotice({ version: null, note: '' }); });   // cannot tell: better to ask
    return () => { alive = false; };
  }, [needRefresh, role, setNeedRefresh]);

  const showUpdate = needRefresh && notice;
  if (!offlineReady && !showUpdate) return null;

  const later = () => { setNotice(null); setNeedRefresh(false); };
  const update = () => { if (notice?.version) markSeen(role, notice.version); updateServiceWorker(true); };

  return (
    <div
      role="status"
      className="fixed bottom-4 inset-x-4 z-50 bg-navy text-white rounded-xl shadow-lg p-4 flex items-center justify-between gap-3"
    >
      {showUpdate ? (
        <>
          <span className="font-bold">{notice.note || 'يوجد إصدار جديد من التطبيق'}</span>
          <span className="flex gap-2 shrink-0">
            <button type="button" onClick={later} className="px-3 py-1 rounded-lg bg-white/10">لاحقاً</button>
            <button type="button" onClick={update} className="px-3 py-1 rounded-lg bg-gold text-navy font-bold">تحديث</button>
          </span>
        </>
      ) : (
        <span className="font-bold">✓ التطبيق جاهز للعمل بدون إنترنت</span>
      )}
    </div>
  );
}
