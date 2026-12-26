import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Pencil, MapPin, Plus } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { deleteRow, deleteTree } from '../db';
import DeleteTreeSheet from '../components/DeleteTreeSheet.jsx';
import { useTables, buildingLabel, lastVisitByFamily, placeCrumbs } from '../data.js';
import { PageHeader, ListLink, Loading, NotFound, PendingBadge, TickBox, SelectToggle } from '../components/ui.jsx';
import SelectionBar from '../components/SelectionBar.jsx';
import MoveSheet from '../components/MoveSheet.jsx';
import { hasLocation, mapsLink } from '../location.js';
import { useSelection, arNum } from '../useSelection.js';

// Families living in one building
export default function Building() {
  const { buildingId } = useParams();
  const navigate = useNavigate();
  const { runSync, user } = useAuth();
  const { data, loading } = useTables(['areas', 'streets', 'buildings', 'families', 'people', 'visits']);
  const [wiping, setWiping] = useState(false);

  const building = data.buildings.find((b) => b.id === buildingId);
  const street = data.streets.find((s) => s.id === building?.street_id);
  const sel = useSelection();
  const [moving, setMoving] = useState(false);
  const [done, setDone] = useState('');
  useEffect(() => {
    if (!done) return undefined;
    const t = setTimeout(() => setDone(''), 6000);
    return () => clearTimeout(t);
  }, [done]);

  const families = useMemo(() => {
    const lastVisit = lastVisitByFamily(data.visits);
    return data.families
      .filter((f) => f.building_id === buildingId)
      .sort((a, b) =>
        `${a.floor_no ?? ''}-${a.apartment_no ?? ''}`.localeCompare(`${b.floor_no ?? ''}-${b.apartment_no ?? ''}`, 'ar', { numeric: true })
      )
      .map((f) => ({ ...f, lastVisit: lastVisit.get(f.id) || f.last_visit_on || null }));
  }, [data, buildingId]);

  if (loading) return <Loading />;
  if (!building) return <NotFound back="/" />;

  const handleDelete = async () => {
    if (families.length > 0) {
      if (user?.delete_mode) { setWiping(true); return; }
      window.alert(user?.can_delete_locations
        ? 'لا يمكن حذف مبنى به أسر. فعّل «وضع الحذف» من قائمة حسابي أولًا، أو انقل الأسر أو احذفها.'
        : 'لا يمكن حذف مبنى به أسر. انقل الأسر أو احذفها أولاً.');
      return;
    }
    if (!window.confirm('حذف هذا المبنى؟')) return;
    await deleteRow('buildings', buildingId);
    runSync();
    navigate(street ? `/street/${street.id}` : '/', { replace: true });
  };

  return (
    <div className="pb-32">
      <PageHeader
        title={buildingLabel(building)}
        subtitle={sel.on ? `تم تحديد ${arNum(sel.ids.size)} من ${arNum(families.length)}` : street?.name}
        action={families.length > 0 ? <SelectToggle on={sel.on} onClick={sel.on ? sel.stop : sel.start} /> : null}
        back={street ? `/street/${street.id}` : '/'}
        crumbs={placeCrumbs({ area: data.areas.find((a) => a.id === street?.area_id), street })}
      />

      <div className="p-4 space-y-3">
        {done && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm font-bold text-green-800">{done}</p>}
        {building.notes && <p className="p-3 rounded-lg bg-white text-gray-700 shadow-sm">{building.notes}</p>}

        {!sel.on && <div className="flex flex-wrap gap-2">
          <Link
            to={`/building/${buildingId}/edit`}
            className="flex-1 bg-gold/15 text-navy border-2 border-gold/50 font-bold p-4 rounded-xl flex items-center justify-center gap-2"
            aria-label="تعديل المبنى"
          >
            <Pencil className="w-5 h-5" /> تعديل المبنى
          </Link>
          {/* the area, street and building are filled in from this page */}
          <Link
            to={`/family/add?building=${buildingId}`}
            className="flex-1 bg-maroon text-white font-bold p-4 rounded-xl flex items-center justify-center gap-2"
          >
            <Plus className="w-5 h-5" /> إضافة أسرة
          </Link>
          {(hasLocation(building) || building.maps_url) && (
            <a
              href={hasLocation(building) ? mapsLink(building.lat, building.lng) : building.maps_url}
              target="_blank"
              rel="noreferrer"
              className="bg-white text-navy font-bold p-4 rounded-xl flex items-center justify-center gap-2 shadow-sm"
            >
              <MapPin className="w-5 h-5" /> فتح الخريطة
            </a>
          )}
        </div>}

        {families.length === 0 && <p className="text-center text-gray-500 pt-4">لا توجد أسر في هذا المبنى</p>}
        {families.map((f) => (sel.on ? (
          <button
            key={f.id}
            type="button"
            onClick={() => sel.toggle(f.id)}
            aria-pressed={sel.ids.has(f.id)}
            className={`flex w-full items-center gap-3 rounded-xl border-2 bg-white p-4 text-right shadow-sm ${sel.ids.has(f.id) ? 'border-maroon bg-maroon/5' : 'border-transparent'}`}
          >
            <TickBox checked={sel.ids.has(f.id)} />
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold text-navy">{f.family_name}</span>
              <span className="text-sm text-gray-500">
                {[f.floor_no && `الدور ${f.floor_no}`, f.apartment_no && `شقة ${f.apartment_no}`].filter(Boolean).join(' · ')}
              </span>
            </span>
          </button>
        ) : (
          <ListLink key={f.id} to={`/family/${f.id}`}>
            <span>
              <span className="font-bold text-lg block">
                {f.family_name}
                <PendingBadge row={f} />
              </span>
              <span className="text-sm text-gray-500">
                {[f.floor_no && `الدور ${f.floor_no}`, f.apartment_no && `شقة ${f.apartment_no}`].filter(Boolean).join(' · ')}
              </span>
            </span>
            <span className={`text-sm font-bold ${f.lastVisit ? 'text-green-700' : 'text-red-600'}`}>
              {f.lastVisit ? `آخر زيارة ${f.lastVisit}` : 'لم تتم زيارتها'}
            </span>
          </ListLink>
        )))}

        {!sel.on && (
          <button type="button" onClick={handleDelete} className="w-full text-red-600 underline pt-6">
            حذف المبنى
          </button>
        )}
      </div>
      {wiping && (
        <DeleteTreeSheet
          title={`حذف ${buildingLabel(building)}؟`}
          lines={[`${arNum(families.length)} أسرة`, `${arNum(data.people.filter((p) => !p.deleted_at && families.some((f) => f.id === p.family_id)).length)} فرد`, 'المبنى نفسه']}
          confirmLabel="حذف المبنى وكل ما فيه"
          onClose={() => setWiping(false)}
          onConfirm={async () => { await deleteTree('buildings', buildingId); runSync(); navigate(street ? `/street/${street.id}` : '/', { replace: true }); }}
        />
      )}
      {sel.on && (
        <SelectionBar
          count={sel.ids.size}
          total={families.length}
          noun="أسر"
          onAll={() => sel.setAll(families.map((f) => f.id))}
          onNone={() => sel.setAll([])}
          onMove={() => setMoving(true)}
        />
      )}
      {moving && (
        <MoveSheet
          kind="families"
          ids={[...sel.ids]}
          from={{ streetId: building.street_id }}
          onClose={() => setMoving(false)}
          onDone={(msg) => { setDone(msg); sel.stop(); }}
        />
      )}
    </div>
  );
}
