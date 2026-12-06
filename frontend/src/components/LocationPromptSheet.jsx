import { useState } from 'react';
import { MapPin, LocateFixed, Loader2 } from 'lucide-react';
import BottomSheet from './BottomSheet.jsx';
import { useAuth } from '../auth.jsx';
import { updateRow } from '../db';
import { getPosition, locationErrorMessage, mapsLink, isAutoMapsLink, shouldSavePosition } from '../location.js';

// Shown when "تسجيل زيارة" is tapped for a building that has no GPS position yet.
// onDone(saved) is called after the position is saved, or when the person skips; the page then opens the visit form.
export default function LocationPromptSheet({ building, neighbours, onDone, onClose }) {
  const { runSync } = useAuth();
  const [phase, setPhase] = useState('idle');   // idle | locating | failed
  const [error, setError] = useState('');

  const record = async (close) => {
    setPhase('locating');
    setError('');
    try {
      const { coords } = await getPosition();
      const reading = { lat: Number(coords.latitude.toFixed(6)), lng: Number(coords.longitude.toFixed(6)), accuracy: Math.round(coords.accuracy) };
      if (!shouldSavePosition(building, reading, neighbours)) {
        setError('موقعك الحالي بعيد عن باقي مباني الشارع، يبدو أنك لست أمام المبنى. يمكنك تخطي هذه الخطوة.');
        setPhase('failed');
        return;
      }
      const patch = { lat: reading.lat, lng: reading.lng, location_accuracy: reading.accuracy };
      if (isAutoMapsLink(building.maps_url)) patch.maps_url = mapsLink(reading.lat, reading.lng);
      await updateRow('buildings', building.id, patch);
      runSync();
      close();
      onDone(true);
    } catch (err) {
      setError(locationErrorMessage(err));
      setPhase('failed');
    }
  };

  return (
    <BottomSheet title="موقع المبنى" onClose={onClose}>
      {(close) => (
        <div className="space-y-4 pb-2 text-center">
          <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-gray-100">
            <MapPin className="h-12 w-12 text-gray-500" />
          </div>
          <h2 className="text-2xl font-extrabold text-navy">موقع المبنى غير مسجل</h2>
          <p className="text-gray-600 leading-relaxed">
            هل تريد تسجيل موقعك الحالي كموقع هذا المبنى أثناء الزيارة؟ يتم ذلك مرة واحدة فقط وتستفيد منه باقي أسر المبنى.
          </p>
          {error && <p role="alert" className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900 text-right">{error}</p>}
          <button
            type="button" disabled={phase === 'locating'} onClick={() => { close(); onDone(false); }}
            className="w-full rounded-xl border-2 border-gray-300 bg-white p-3.5 text-lg font-bold text-gray-600 disabled:opacity-50"
          >
            تخطي ومتابعة الزيارة
          </button>
          <button
            type="button" disabled={phase === 'locating'} onClick={() => record(close)}
            className="w-full rounded-xl bg-maroon p-3.5 text-lg font-bold text-white flex items-center justify-center gap-2 disabled:opacity-70"
          >
            {phase === 'locating' ? <><Loader2 className="h-5 w-5 animate-spin" /> جارٍ تحديد الموقع...</> : <><LocateFixed className="h-5 w-5" /> {phase === 'failed' ? 'إعادة المحاولة' : 'تسجيل موقعي الآن'}</>}
          </button>
        </div>
      )}
    </BottomSheet>
  );
}
