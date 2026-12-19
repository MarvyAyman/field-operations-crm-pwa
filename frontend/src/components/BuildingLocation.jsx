import { Loader2, MapPin, Navigation, RefreshCw, Trash2, X } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { updateRow } from '../db';
import { useLocationCapture } from '../useLocationCapture.js';
import { accuracyLabel, hasLocation, isAutoMapsLink, mapsLink } from '../location.js';

const STATUS_STYLE = {
  working: 'bg-gray-100 text-gray-700',
  success: 'bg-green-50 text-green-800',
  warning: 'bg-amber-50 text-amber-800',
  error: 'bg-red-50 text-red-700',
};

// The building page's «موقع المبنى» card: see the saved position, record it again from where you stand now
// (when the first one was wrong), or clear it to record it later.
export default function BuildingLocation({ building }) {
  const { runSync } = useAuth();
  const { status, busy, capture, dismiss } = useLocationCapture(building);
  const located = hasLocation(building);
  const quality = accuracyLabel(building);

  const clear = async () => {
    if (!window.confirm('مسح موقع هذا المبنى؟ يمكنك تسجيله من جديد في أي وقت.')) return;
    const patch = { lat: null, lng: null, location_accuracy: null };
    if (isAutoMapsLink(building.maps_url)) patch.maps_url = null;   // a link made from the old position would point to the wrong place
    await updateRow('buildings', building.id, patch);
    runSync();
  };

  return (
    <section className="rounded-2xl bg-white p-3 shadow-sm">
      <div className="flex items-center gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${located ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-400'}`}>
          <MapPin className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-navy">موقع المبنى</p>
          <p className="text-sm text-gray-500">
            {located ? `محفوظ${quality ? ` · ${quality}` : ''}${Number.isFinite(building.location_accuracy) ? ` (±${Math.round(building.location_accuracy)} م)` : ''}` : 'لم يُسجَّل بعد'}
          </p>
        </div>
        {located && (
          <a
            href={mapsLink(building.lat, building.lng)} target="_blank" rel="noopener noreferrer" aria-label="فتح موقع المبنى في الخرائط"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-200 text-navy"
          >
            <Navigation className="h-5 w-5" />
          </a>
        )}
      </div>

      <div className="mt-3 flex gap-2">
        <button
          type="button" onClick={capture} disabled={busy}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-maroon p-2.5 font-bold text-maroon disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : located ? <RefreshCw className="h-5 w-5" /> : <MapPin className="h-5 w-5" />}
          {located ? 'تسجيل الموقع من جديد' : 'تسجيل الموقع'}
        </button>
        {located && (
          <button type="button" onClick={clear} disabled={busy} aria-label="مسح الموقع" className="flex w-12 shrink-0 items-center justify-center rounded-xl border-2 border-red-200 text-red-600 disabled:opacity-60">
            <Trash2 className="h-5 w-5" />
          </button>
        )}
      </div>

      <p className="mt-2 text-xs text-gray-500">يُحفظ التغيير فورًا، دون الحاجة لزر «حفظ» في آخر الصفحة.</p>

      {status && (
        <p role="status" className={`mt-2 flex items-start justify-between gap-2 rounded-lg p-3 text-sm ${STATUS_STYLE[status.kind]}`}>
          <span>{status.text}</span>
          {status.kind !== 'working' && (
            <button type="button" onClick={dismiss} aria-label="إغلاق الرسالة" className="shrink-0 p-0.5"><X className="h-4 w-4" /></button>
          )}
        </p>
      )}
    </section>
  );
}
