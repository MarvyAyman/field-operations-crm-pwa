import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Plus, MapPin, Navigation, Loader2, X } from 'lucide-react';
import { useTables, placeCrumbs } from '../data.js';
import { useAuth } from '../auth.jsx';
import { deleteTree } from '../db';
import DeleteTreeSheet from '../components/DeleteTreeSheet.jsx';
import { treeCounts, treeLines } from '../deleteTree.js';
import { PageHeader, ListLink, Loading, NotFound, PendingBadge, TickBox, SelectToggle } from '../components/ui.jsx';
import SelectionBar from '../components/SelectionBar.jsx';
import MoveSheet from '../components/MoveSheet.jsx';
import { useSelection, arNum } from '../useSelection.js';
import { useLocationCapture } from '../useLocationCapture.js';
import { hasLocation, mapsLink } from '../location.js';

const STATUS_STYLE = {
  working: 'bg-gray-100 text-gray-700',
  success: 'bg-green-50 text-green-800',
  warning: 'bg-amber-50 text-amber-800',
  error: 'bg-red-50 text-red-700',
};

// One building: the link to its page + the "add location" pin beside it + the result message
function BuildingRow({ b, selecting, checked, onToggle }) {
  const { status, busy, capture, dismiss } = useLocationCapture(b);
  const located = hasLocation(b);
  // under the number: the direction, then the building notes ("بجوار الصيدلية، عمارة بها مصعد")
  const details = [b.direction, b.notes].map((x) => String(x ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean).join('، ');

  if (selecting) {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={checked}
        className={`flex w-full items-center gap-3 rounded-xl border-2 bg-white p-4 text-right shadow-sm ${checked ? 'border-maroon bg-maroon/5' : 'border-transparent'}`}
      >
        <TickBox checked={checked} />
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-bold text-navy">مبنى {b.house_no}</span>
          {details && <span className="block line-clamp-2 text-sm text-gray-600">{details}</span>}
        </span>
        <span className="shrink-0 text-sm text-gray-500">{b.familyCount} أسرة</span>
      </button>
    );
  }

  return (
    <div>
      <div className="flex items-stretch gap-2">
        <div className="flex-1 min-w-0">
          <ListLink to={`/building/${b.id}`}>
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-lg">
                مبنى {b.house_no}
                <PendingBadge row={b} />
              </span>
              {details && <span className="block text-sm text-gray-600 line-clamp-2">{details}</span>}
            </span>
            <span className="text-sm text-gray-500 shrink-0 pr-3">{b.familyCount} أسرة</span>
          </ListLink>
        </div>

        {located && (
          <a
            href={mapsLink(b.lat, b.lng)}
            target="_blank"
            rel="noopener noreferrer"
            title="فتح الموقع في الخرائط (يحتاج إنترنت)"
            aria-label="فتح موقع المبنى في الخرائط"
            className="w-12 rounded-xl bg-white shadow-sm flex items-center justify-center text-navy"
          >
            <Navigation className="w-5 h-5" />
          </a>
        )}

        {/* the pin shows only while the building has no location; once located (green) it is hidden */}
        {!located && (
          <button
            type="button"
            onClick={capture}
            disabled={busy}
            title={located ? 'تحديث موقع المبنى' : 'إضافة موقع المبنى'}
            aria-label={located ? 'تحديث موقع المبنى' : 'إضافة موقع المبنى'}
            className={`w-14 rounded-xl border-2 bg-white shadow-sm flex items-center justify-center disabled:opacity-60 ${
              located ? 'border-green-600/40 text-green-700' : 'border-transparent text-maroon'
            }`}
          >
            {busy ? <Loader2 className="w-6 h-6 animate-spin" /> : <MapPin className="w-6 h-6" fill={located ? 'currentColor' : 'none'} />}
          </button>
        )}
      </div>

      {status && (
        <p role="status" className={`mt-1 p-3 rounded-lg text-sm flex items-start justify-between gap-2 ${STATUS_STYLE[status.kind]}`}>
          <span>{status.text}</span>
          {status.kind !== 'working' && (
            <button type="button" onClick={dismiss} aria-label="إغلاق الرسالة" className="shrink-0 p-0.5">
              <X className="w-4 h-4" />
            </button>
          )}
        </p>
      )}
    </div>
  );
}

// Buildings of one street
export default function Street() {
  const { streetId } = useParams();
  const { data, loading } = useTables(['areas', 'streets', 'buildings', 'families', 'people']);
  const { user, runSync } = useAuth();
  const [wiping, setWiping] = useState(false);

  const street = data.streets.find((s) => s.id === streetId);
  const sel = useSelection();
  const [moving, setMoving] = useState(false);
  const [done, setDone] = useState('');
  useEffect(() => {
    if (!done) return undefined;
    const t = setTimeout(() => setDone(''), 6000);
    return () => clearTimeout(t);
  }, [done]);

  const buildings = useMemo(() => {
    const per = new Map();
    for (const f of data.families) per.set(f.building_id, (per.get(f.building_id) || 0) + 1);
    return data.buildings
      .filter((b) => b.street_id === streetId)
      .sort((a, b) => String(a.house_no ?? '').localeCompare(String(b.house_no ?? ''), 'ar', { numeric: true }))
      .map((b) => ({ ...b, familyCount: per.get(b.id) || 0 }));
  }, [data, streetId]);

  if (loading) return <Loading />;
  if (!street) return <NotFound back="/" />;

  return (
    <div className="pb-32">
      <PageHeader
        title={street.name}
        subtitle={sel.on ? `تم تحديد ${arNum(sel.ids.size)} من ${arNum(buildings.length)}` : `${buildings.length} مبنى`}
        back={`/area/${street.area_id}`}
        crumbs={placeCrumbs({ area: data.areas.find((a) => a.id === street.area_id) })}
        action={buildings.length > 0 ? <SelectToggle on={sel.on} onClick={sel.on ? sel.stop : sel.start} /> : null}
      />
      <div className="p-4 space-y-3">
        {done && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm font-bold text-green-800">{done}</p>}
        {!sel.on && <Link
          to={`/building/add?street=${streetId}`}
          className="w-full bg-maroon text-white font-bold p-4 rounded-xl flex items-center justify-center gap-2"
        >
          <Plus className="w-5 h-5" /> إضافة مبنى
        </Link>}

        {buildings.length === 0 && <p className="text-center text-gray-500 pt-4">لا توجد مبانٍ في هذا الشارع</p>}
        {buildings.map((b) => (
          <BuildingRow key={b.id} b={b} selecting={sel.on} checked={sel.ids.has(b.id)} onToggle={() => sel.toggle(b.id)} />
        ))}
      </div>
      {sel.on && (
        <SelectionBar
          count={sel.ids.size}
          total={buildings.length}
          noun="مبانٍ"
          onAll={() => sel.setAll(buildings.map((b) => b.id))}
          onNone={() => sel.setAll([])}
          onMove={() => setMoving(true)}
          onDelete={user?.delete_mode ? () => setWiping(true) : undefined}
        />
      )}
      {wiping && (
        <DeleteTreeSheet
          title={`حذف ${arNum(sel.ids.size)} ${sel.ids.size === 1 ? 'مبنى' : 'مبانٍ'}؟`}
          lines={treeLines(treeCounts(data, { buildingIds: [...sel.ids] }))}
          confirmLabel="حذف المحدد وكل ما فيه"
          onClose={() => setWiping(false)}
          onConfirm={async () => {
            const n = sel.ids.size;
            for (const id of sel.ids) await deleteTree('buildings', id);
            runSync(); sel.stop(); setDone(`تم حذف ${arNum(n)} ${n === 1 ? 'مبنى' : 'مبانٍ'}`);
          }}
        />
      )}
      {moving && (
        <MoveSheet
          kind="buildings"
          ids={[...sel.ids]}
          from={{ streetId }}
          onClose={() => setMoving(false)}
          onDone={(msg) => { setDone(msg); sel.stop(); }}
        />
      )}
    </div>
  );
}
