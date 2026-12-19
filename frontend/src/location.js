// Saving a building's GPS position.
// Same idea as the reference project: ask the browser for a high-accuracy position,
// turn every failure into a clear Arabic message, and store lat / lng / accuracy.
// GPS works without internet on phones; the result is saved on the device and sent later.

const MAPS_PREFIX = 'https://www.google.com/maps?q=';

// Position is considered "weak" above this many metres
export const WEAK_ACCURACY_M = 100;

export const hasLocation = (b) => Number.isFinite(b?.lat) && Number.isFinite(b?.lng);
export const mapsLink = (lat, lng) => `${MAPS_PREFIX}${lat},${lng}`;

// Keep a link the servant typed by hand; only (re)generate our own
export const isAutoMapsLink = (url) => !url || url.startsWith(MAPS_PREFIX);

// Phone GPS needs time: the first fix is usually 20-50 m off and tightens to a few metres over 10-30 seconds
// outdoors. So instead of taking the first reading, listen for a while and keep the best one.
export const TARGET_ACCURACY_M = 5;   // stop as soon as a reading is this good

// Asks the browser for the position. The browser itself shows the "allow location?" prompt.
//   maxMs      the longest to listen (it stops earlier once a reading reaches `target`)
//   onProgress called with the best accuracy so far (metres), to show «جاري تحسين الدقة»
// Resolves like getCurrentPosition: { coords: { latitude, longitude, accuracy } } of the BEST reading.
export function getPosition({ maxMs = 12000, target = TARGET_ACCURACY_M, onProgress } = {}) {
  return new Promise((resolve, reject) => {
    if (!window.isSecureContext) return reject({ code: 'INSECURE' });
    if (!navigator.geolocation) return reject({ code: 'UNSUPPORTED' });
    let best = null;
    let lastError = null;
    let watchId = null;
    let timer = null;
    const finish = () => {
      clearTimeout(timer);
      if (watchId != null) navigator.geolocation.clearWatch(watchId);
      if (best) resolve({ coords: best }); else reject(lastError || { code: 3 });
    };
    watchId = navigator.geolocation.watchPosition(
      ({ coords }) => {
        if (!Number.isFinite(coords.accuracy)) return;
        if (!best || coords.accuracy < best.accuracy) {
          best = { latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy };
          onProgress?.(Math.round(best.accuracy));
        }
        if (best.accuracy <= target) finish();
      },
      (err) => {
        lastError = err;
        if (err.code === 1) finish();   // permission denied: nothing to wait for
      },
      {
        enableHighAccuracy: true, // use GPS, not just Wi-Fi / mobile towers
        timeout: 20000,
        maximumAge: 0,            // never reuse an old position
      },
    );
    timer = setTimeout(finish, maxMs);
  });
}

// Why it failed, in Arabic, and what to do about it
export function locationErrorMessage(err) {
  switch (err?.code) {
    case 1:
      return 'تم رفض إذن الموقع. اسمح للموقع بالوصول إلى موقعك من إعدادات المتصفح (أيقونة القفل بجانب العنوان، أو إعدادات الموقع في الهاتف) ثم حاول مرة أخرى.';
    case 2:
      return 'تعذّر تحديد موقعك. تأكد من تشغيل خدمة الموقع (GPS) في هاتفك، ويُفضَّل تشغيل الواي فاي أو بيانات الهاتف لتحسين الدقة، ثم حاول مرة أخرى.';
    case 3:
      return 'انتهت مهلة تحديد الموقع. اخرج إلى مكان مفتوح أو اقترب من نافذة، وتأكد من تشغيل GPS، ثم حاول مرة أخرى.';
    case 'INSECURE':
      return 'تحديد الموقع يعمل فقط على اتصال آمن (HTTPS) أو على localhost. افتح التطبيق من الرابط الآمن.';
    case 'UNSUPPORTED':
      return 'هذا المتصفح أو الجهاز لا يدعم تحديد الموقع.';
    default:
      return 'تعذّر تحديد الموقع لسبب غير معروف. حاول مرة أخرى.';
  }
}

// ---- quality + "best reading wins" -------------------------------------------------------------------------------
export const GOOD_ACCURACY_M = 30;   // "دقيق"
export const FAR_FROM_NEIGHBOURS_M = 1500; // a reading this far from every located building on the street is not "on site"

// "دقيق" | "متوسط" | "تقريبي" | null (no position / accuracy unknown)
export function accuracyLabel(b) {
  if (!hasLocation(b)) return null;
  const a = b.location_accuracy;
  if (!Number.isFinite(a)) return null;
  if (a <= GOOD_ACCURACY_M) return 'دقيق';
  if (a <= WEAK_ACCURACY_M) return 'متوسط';
  return 'تقريبي';
}

export function distanceMeters(lat1, lng1, lat2, lng2) {
  const rad = (d) => (d * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2
    + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(a));
}

// Should this reading become the building's saved position?
//  - the building has none  -> yes (even a rough one is better than nothing; a better one replaces it later)
//  - it has one             -> only a clearly better reading (30% tighter and at least 3 m better),
//                              and never one that jumps far away from the saved one (probably not on site)
//  - `neighbours`: other buildings of the same street that have a position (to reject readings taken far from the street)
export function shouldSavePosition(building, reading, neighbours = []) {
  if (!reading || !Number.isFinite(reading.lat) || !Number.isFinite(reading.lng) || !Number.isFinite(reading.accuracy)) return false;
  if (hasLocation(building)) {
    const old = Number.isFinite(building.location_accuracy) ? building.location_accuracy : WEAK_ACCURACY_M;
    const better = reading.accuracy < old * 0.7 && old - reading.accuracy >= 3;
    const jump = distanceMeters(building.lat, building.lng, reading.lat, reading.lng);
    return better && jump <= old + reading.accuracy + 150;
  }
  const located = neighbours.filter(hasLocation);
  if (located.length === 0) return true;
  const nearest = Math.min(...located.map((n) => distanceMeters(n.lat, n.lng, reading.lat, reading.lng)));
  return nearest <= FAR_FROM_NEIGHBOURS_M;
}
