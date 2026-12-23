import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Check, X, Clock, Plus, Pencil, CalendarRange, Trash2, Copy } from 'lucide-react';
import TabHeader, { AddButton } from '../components/TabHeader.jsx';
import BottomSheet from '../components/BottomSheet.jsx';
import { useAuth } from '../auth.jsx';
import { useTables, addressLookup } from '../data.js';
import { SelectToggle, TickBox } from '../components/ui.jsx';
import { deleteRow, updateRow } from '../db';
import RecordSheet from '../confession/RecordSheet.jsx';
import { KINDS, KIND_ORDER, PERSON_KINDS, groupByDay, timeLabel } from '../agenda/appointments.js';
import { priestsOf } from '../confession/confessors.js';

const WEEK = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة']; // the week starts on Saturday
const pad = (n) => String(n).padStart(2, '0');
const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const ar = (n) => Number(n).toLocaleString('ar-EG', { useGrouping: false });
const monthName = (y, m) => new Date(y, m, 1).toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
const dayTitle = (y, m, d) => new Date(y, m, d, 12).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });

// the period as [from, to] dates + the card label; the week starts on Saturday
function periodRange(kind, now) {
  if (kind === 'week') {
    const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 1) % 7));
    const to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 6);
    return { from: iso(from.getFullYear(), from.getMonth(), from.getDate()), to: iso(to.getFullYear(), to.getMonth(), to.getDate()), label: 'زيارات هذا الأسبوع' };
  }
  if (kind === 'year') return { from: `${now.getFullYear()}-01-01`, to: `${now.getFullYear()}-12-31`, label: `زيارات ${ar(now.getFullYear())}` };
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return { from: iso(now.getFullYear(), now.getMonth(), 1), to: iso(now.getFullYear(), now.getMonth(), last), label: `زيارات ${now.toLocaleDateString('ar-EG', { month: 'long' })}` };
}
// a free "from … to" range (either end can stay empty)
function customRange(from, to) {
  const [a, b] = from && to && from > to ? [to, from] : [from, to];
  const fmt = (d) => new Date(...d.split('-').map((n, i) => (i === 1 ? n - 1 : +n)), 12).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
  const label = a && b ? `زيارات من ${fmt(a)} إلى ${fmt(b)}` : a ? `زيارات من ${fmt(a)}` : `زيارات حتى ${fmt(b)}`;
  return { from: a || '0000-01-01', to: b || '9999-12-31', label };
}
const TABS = [['week', 'هذا الأسبوع'], ['month', 'هذا الشهر'], ['year', 'هذا العام']];

// "Visit tracking": a month calendar of the visits registered by the logged-in member
// "٧:١٥ م" — the time of day the visit was registered (device time zone); empty if unknown
const visitTime = (iso) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }) : '';
};

export default function FollowUp() {
  const { user, runSync } = useAuth();
  const { data } = useTables(['visits', 'families', 'buildings', 'streets', 'areas', 'lookup_values', 'appointments', 'people']);
  const navigate = useNavigate();
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const location = useLocation();
  const now = new Date();
  const todayIso = iso(now.getFullYear(), now.getMonth(), now.getDate());
  // leaving to a family: the day stays in this history entry, so coming back (the back button) reopens the day's sheet
  const remember = () => navigate('.', { replace: true, state: { ...location.state, day: picked } });
  const cameFrom = location.state?.day || null; // after saving an appointment the form sends us back to its day
  const [cursor, setCursor] = useState(() => (cameFrom ? { y: +cameFrom.slice(0, 4), m: +cameFrom.slice(5, 7) - 1 } : { y: now.getFullYear(), m: now.getMonth() }));
  const [picked, setPicked] = useState(cameFrom); // 'YYYY-MM-DD'
  const [selecting, setSelecting] = useState(false);   // the day sheet's «تحديد» mode: tick several appointments and delete them together
  const [sel, setSel] = useState(() => new Set());
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [filter, setFilter] = useState('all');   // all / visit / meeting / communion
  const [recording, setRecording] = useState(null); // the communion / confession appointment being recorded
  const [shown, setShown] = useState(() => new Set()); // calendar filter (several can be on); none on = show everything
  const toggleShown = (k) => setShown((prev) => { const next = new Set(prev); if (next.has(k)) next.delete(k); else next.add(k); return next; });
  const [kind, setKind] = useState('month');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [showRange, setShowRange] = useState(false); // the "فترة مخصصة" dates
  const custom = !!(from || to);
  const [swapped, setSwapped] = useState(false);   // short note after the two dates were put in the right order
  // the second date can't be before the first: the two are exchanged and the person is told
  const pickFrom = (v) => { if (v && to && v > to) { setFrom(to); setTo(v); setSwapped(true); } else { setFrom(v); setSwapped(false); } };
  const pickTo = (v) => { if (v && from && v < from) { setTo(from); setFrom(v); setSwapped(true); } else { setTo(v); setSwapped(false); } };
  const swipe = useRef(null);   // the finger on the calendar: start point + whether it is a sideways drag
  const [drag, setDrag] = useState({ x: 0, anim: false });   // the calendar follows the finger, then slides to the next month
  const range = custom ? customRange(from, to) : periodRange(kind, now);

  // my visits by day (a visit not yet synced was made on this phone, so it is mine too)
  const byDay = useMemo(() => {
    const map = new Map();
    for (const v of data.visits) {
      if (v.deleted_at || !v.visited_on) continue;
      const mine = v.created_by ? v.created_by === user?.id : !!v._pending;
      if (!mine) continue;
      if (!map.has(v.visited_on)) map.set(v.visited_on, []);
      map.get(v.visited_on).push(v);
    }
    return map;
  }, [data.visits, user?.id]);

  // my planned visits / meetings / communions, by day
  const apptByDay = useMemo(() => groupByDay(data.appointments), [data.appointments]);

  // my visits in the chosen period: distinct families + total visits
  const totals = (() => {
    const fams = new Set();
    let visits = 0;
    for (const [day, list] of byDay) {
      if (day < range.from || day > range.to) continue;
      visits += list.length;
      list.forEach((v) => fams.add(v.family_id));
    }
    let appts = 0;
    for (const [day, list] of apptByDay) if (day >= range.from && day <= range.to) appts += list.length;
    return { families: fams.size, visits, appts };
  })();

  const { y, m } = cursor;
  const move = (delta) => setCursor(({ y: cy, m: cm }) => { const d = new Date(cy, cm + delta, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const neighbour = (delta) => { const d = new Date(y, m + delta, 1); return { y: d.getFullYear(), m: d.getMonth() }; };
  const next = neighbour(1);
  const prev = neighbour(-1);
  const wrap = useRef(null);
  // commit a month change with the same slide the finger started (also used by the arrows)
  const slide = (dir) => {
    if (drag.anim) return;
    const w = wrap.current?.clientWidth || 320;
    setDrag({ x: dir * w, anim: true });
    setTimeout(() => { move(dir); setDrag({ x: 0, anim: false }); }, 260);
  };
  // one month of the calendar; the previous and next month sit beside it so they slide in while the finger drags
  const renderGrid = (y, m, pct) => {
    const offset = (new Date(y, m, 1).getDay() + 1) % 7; // Saturday = 0
    const days = new Date(y, m + 1, 0).getDate();
    // the grid also shows the last days of the previous month and the first of the next (greyed)
    const cells = [];
    for (let i = 0; i < offset; i += 1) { const dt = new Date(y, m, i - offset + 1); cells.push({ key: iso(dt.getFullYear(), dt.getMonth(), dt.getDate()), d: dt.getDate(), out: true }); }
    for (let d = 1; d <= days; d += 1) cells.push({ key: iso(y, m, d), d, out: false });
    for (let d = 1; cells.length % 7; d += 1) { const dt = new Date(y, m + 1, d); cells.push({ key: iso(dt.getFullYear(), dt.getMonth(), dt.getDate()), d: dt.getDate(), out: true }); }
    const rows = cells.length / 7;
    return (
            <div
              key={`${y}-${m}`} data-page={pct === 0 ? 'cur' : 'side'} inert={pct !== 0} aria-hidden={pct !== 0 ? 'true' : undefined}
              className="grid grid-cols-[repeat(7,minmax(0,1fr))] pt-1"
              style={{ gridArea: '1 / 1', gridTemplateRows: `repeat(${rows}, minmax(4.5rem, 1fr))`, transform: `translateX(calc(${pct}% + ${drag.x}px))`, transition: drag.anim ? 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none' }}
            >
              {cells.map(({ key, d, out }, idx) => {
                const hasVisit = byDay.has(key);
                const hasAppt = apptByDay.has(key);
                const isToday = key === todayIso;
                // the chosen week / dates are one continuous gold band; it is rounded where it starts / ends and at the row edges
                const inPeriod = ((from && to) || (!custom && kind === 'week')) && key >= range.from && key <= range.to;   // dates: only once BOTH are chosen; the greyed days of the next / previous month are highlighted too, so the band reads as one piece
              // each row of the band is a rounded pill; it stays flat only where the period goes on past the first / last day shown
              const col = idx % 7;                                   // 0 = Saturday = the right edge (the page is RTL)
              const bandStart = inPeriod && (key === range.from || (col === 0 && !(idx === 0 && range.from < key)));
              const bandEnd = inPeriod && (key === range.to || (col === 6 && !(idx === cells.length - 1 && range.to > key)));
              const [cy, cm] = key.split('-').map(Number);
                return (
                  <div key={key} className="relative flex min-w-0">
                    {inPeriod && <span aria-hidden="true" data-band className={`absolute inset-y-0.5 inset-x-0 bg-gold/25 ${bandStart ? 'rounded-r-[2rem]' : ''} ${bandEnd ? 'rounded-l-[2rem]' : ''}`} />}
                  <button
                    type="button"
                    onClick={() => setPicked(key)}
                    aria-label={`${dayTitle(cy, cm - 1, d)}${hasAppt ? ' — فيه مواعيد' : ''}${hasVisit ? ' — فيه زيارات' : ''}`}
                    className="relative m-0.5 flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-lg font-bold"
                  >
                    <span className={`flex h-8 w-8 items-center justify-center rounded-full ${isToday ? 'bg-maroon text-white' : out ? 'text-gray-300' : 'text-navy'}`}>{ar(d)}</span>
                    <span className="flex min-h-[1.375rem] flex-col items-center justify-start gap-0.5">
                      {(() => {
                        // everything the day holds as small marks; 4 or 5 of them go on two lines (3 over 2) so they never get squeezed
                        const marks = [];
                        if (hasVisit && (shown.size === 0 || shown.has('done'))) marks.push('done');
                        for (const k of KIND_ORDER) {
                          if ((shown.size === 0 || shown.has(k)) && apptByDay.get(key)?.some((a) => a.kind === k && !(k === 'visit' && isDone(a)))) marks.push(k);
                        }
                        const perRow = marks.length > 3 ? 3 : marks.length || 1;
                        const lines = [];
                        for (let n = 0; n < marks.length; n += perRow) lines.push(marks.slice(n, n + perRow));
                        return lines.map((line, n) => (
                          <span key={n} className="flex h-3.5 items-center justify-center gap-1">
                            {line.map((k) => k === 'done' ? (
                              <span key={k} className={`flex h-3.5 w-3.5 items-center justify-center rounded-full ${out ? 'bg-gold/15' : 'bg-gold/30'}`}>
                                <Check data-tick className="h-2.5 w-2.5" strokeWidth={3.5} />
                              </span>
                            ) : (
                              <span key={k} data-dot={k} className={`h-2 w-2 rounded-full ${KINDS[k].dot} ${out ? 'opacity-40' : ''}`} />
                            ))}
                          </span>
                        ));
                      })()}
                    </span>
                  </button>
                  </div>
                );
              })}
            </div>
    );
  };

  const familyById = useMemo(() => new Map(data.families.map((f) => [f.id, f])), [data.families]);
  const buildingById = useMemo(() => new Map(data.buildings.map((b) => [b.id, b])), [data.buildings]);
  const streetById = useMemo(() => new Map(data.streets.map((s) => [s.id, s])), [data.streets]);
  const lookupLabel = (id) => data.lookup_values.find((l) => l.id === id)?.label;
  const where = (f) => {
    const b = buildingById.get(f?.building_id);
    const s = streetById.get(b?.street_id);
    return [s?.name, b?.house_no && `مبنى ${b.house_no}`].filter(Boolean).join(' · ');
  };

  const addressOf = useMemo(() => addressLookup(data), [data.families, data.buildings, data.streets, data.areas]); // eslint-disable-line react-hooks/exhaustive-deps
  // a planned visit counts as done once I registered a visit to that family on that day
  const visitedKeys = useMemo(() => {
    const set = new Set();
    for (const [day, list] of byDay) list.forEach((v) => set.add(`${v.family_id}|${day}`));
    return set;
  }, [byDay]);
  const isDone = (a) => a.status === 'done' || (a.kind === 'visit' && visitedKeys.has(`${a.family_id}|${a.starts_on}`));

  // the planned ones follow the type filters; the visits I registered that day have their own filter and section
  const dayVisits = picked ? byDay.get(picked) || [] : [];
  const f = filter === 'done' && dayVisits.length === 0 ? 'all' : filter; // the registered-visits chip only exists on a day that has some
  // a planned visit I registered turns into a registered visit (shown in its own section), it doesn't stay in the list
  const dayAppts = (picked ? apptByDay.get(picked) || [] : []).filter((a) => !(a.kind === 'visit' && isDone(a)));
  const pickedAppts = dayAppts.filter((a) => f === 'all' || a.kind === f);
  const pickedVisits = f === 'all' || f === 'done' ? dayVisits : [];
  const addUrl = (day) => `/agenda/new?date=${day}${KIND_ORDER.includes(f) ? `&kind=${f}` : ''}`;
  const toggleSel = (id) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const selectedIds = pickedAppts.filter((a) => sel.has(a.id)).map((a) => a.id);   // only what the current tab shows (only appointments can be deleted here)
  const selectable = [...pickedAppts.map((a) => a.id), ...pickedVisits.map((v) => v.id)];   // appointments and registered visits can be selected (for copy)
  const selectedCount = selectable.filter((id) => sel.has(id)).length;
  // the head of the family's name (a family's visit, or the family of the person for communion / confession); a meeting keeps its own title
  const headName = (familyId) => {
    const members = data.people.filter((p) => p.family_id === familyId && !p.deleted_at);
    const isHead = (p) => lookupLabel(p.relation_id) === 'رب الأسرة' || String(p.person_no).trim() === '1';
    return (members.find(isHead) || [...members].sort((a, b) => Number(a.person_no) - Number(b.person_no))[0])?.full_name || familyById.get(familyId)?.family_name || '';
  };
  const copySelected = async () => {
    const names = [];
    for (const a of pickedAppts.filter((x) => sel.has(x.id))) names.push(headName(a.family_id || data.people.find((p) => p.id === a.person_id)?.family_id) || a.title || '');
    for (const v of pickedVisits.filter((x) => sel.has(x.id))) names.push(headName(v.family_id));
    const text = [...new Set(names.filter(Boolean))].join('\n');
    try { await navigator.clipboard.writeText(text); } catch {
      const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); } catch { /* the sheet stays open: nothing lost */ }
      t.remove();
    }
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };
  const deleteSelected = async () => {
    if (!window.confirm(`حذف ${ar(selectedIds.length)} من المواعيد؟`)) return;
    setDeleting(true);
    for (const id of selectedIds) await deleteRow('appointments', id);
    runSync();
    setDeleting(false); setSelecting(false); setSel(new Set());
  };
  const markDone = (a, done) => updateRow('appointments', a.id, { status: done ? 'done' : 'planned', done_at: done ? new Date().toISOString() : null }).then(() => runSync());
  const apptCount = dayAppts.length + dayVisits.length;
  const [py, pm, pd] = picked ? picked.split('-').map(Number) : [];

  return (
    <div className="flex flex-col min-h-dvh pb-28 overflow-x-hidden">
      <TabHeader title="مواعيدي" subtitle="اختر يومًا لعرض المواعيد والزيارات">
        <AddButton label="موعد" onClick={() => navigate(addUrl(picked || todayIso), { state: { from: picked } })} />
      </TabHeader>

      <main className="flex min-w-0 flex-1 flex-col gap-3 p-4">
        <div className="flex items-stretch gap-2">
          <div role="tablist" className="flex min-w-0 flex-1 rounded-2xl bg-gray-200/60 p-1 text-[13px]">
            {TABS.map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={!custom && kind === k} onClick={() => { setKind(k); setFrom(''); setTo(''); setShowRange(false); }} className={`min-w-0 flex-1 whitespace-nowrap rounded-xl px-1 py-2 font-bold leading-tight ${!custom && kind === k ? 'bg-maroon text-white' : 'text-gray-500'}`}>{l}</button>
            ))}
          </div>
          <button
            type="button" aria-pressed={showRange || custom} onClick={() => setShowRange((v) => !v)}
            className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-2xl px-2.5 text-xs font-bold ${showRange || custom ? 'bg-maroon text-white' : 'bg-gray-200/60 text-gray-500'}`}
          >
            <CalendarRange className="h-4 w-4" />مخصص
          </button>
        </div>

        {(showRange || custom) && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <label className="flex min-w-[9.5rem] flex-1 items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2">
              <span className="text-gray-500">من</span>
              <input type="date" aria-label="من تاريخ" value={from} onChange={(e) => pickFrom(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm font-bold text-navy" />
            </label>
            <label className="flex min-w-[9.5rem] flex-1 items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2">
              <span className="text-gray-500">إلى</span>
              <input type="date" aria-label="إلى تاريخ" value={to} onChange={(e) => pickTo(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm font-bold text-navy" />
            </label>
            {swapped && <p role="status" className="w-full text-xs font-bold text-amber-700">التاريخ الثاني كان قبل الأول، فبدّلتهما لك.</p>}
            {custom && (
              <button type="button" onClick={() => { setFrom(''); setTo(''); setSwapped(false); }} aria-label="مسح المدة" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-gray-200 text-gray-500"><X className="w-5 h-5" /></button>
            )}
          </div>
        )}

        <section aria-label="ملخص الفترة" className={`rounded-2xl border border-gray-200 bg-white px-4 py-3 shadow-sm ${custom ? 'space-y-2' : 'flex items-center gap-3'}`}>
          <h3 className={`min-w-0 text-sm font-bold text-navy ${custom ? '' : 'flex-1 truncate'}`}>{custom ? 'ملخص زيارات الفترة المحددة' : `ملخص زيارات ${TABS.find(([k]) => k === kind)[1]}`}</h3>
          <div className="flex items-center gap-3">
            <p className="flex items-baseline gap-1.5"><span data-visited className="text-xl font-bold text-navy">{ar(totals.families)}</span><span className="text-xs text-gray-500">أسرة</span></p>
            <span className="h-6 w-px bg-gray-200" />
            <p className="flex items-baseline gap-1.5"><span data-visits className="text-xl font-bold text-navy">{ar(totals.visits)}</span><span className="text-xs text-gray-500">زيارة</span></p>
          </div>
        </section>

        <div className="flex items-center justify-between">
          <button type="button" onClick={() => slide(-1)} aria-label="الشهر السابق" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white shadow-sm">
            <ChevronRight className="w-5 h-5" />
          </button>
          <h2 className="min-w-0 text-center text-2xl font-bold text-navy">{monthName(y, m)}</h2>
          <button type="button" onClick={() => slide(1)} aria-label="الشهر التالي" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white shadow-sm">
            <ChevronLeft className="w-5 h-5" />
          </button>
        </div>

        <div
          className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white p-2 shadow-sm"
          style={{ touchAction: 'pan-y' }}
          onTouchStart={(e) => { const { clientX: x, clientY: y0 } = e.touches[0]; swipe.current = { x, y: y0, h: null, lx: x, lt: e.timeStamp, v: 0 }; }}
          onTouchMove={(e) => {
            const s0 = swipe.current;
            if (!s0 || drag.anim) return;
            const cx = e.touches[0].clientX;
            const dx = cx - s0.x;
            const dy = e.touches[0].clientY - s0.y;
            if (s0.h === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) s0.h = Math.abs(dx) > Math.abs(dy) * 1.2;   // sideways drag or a scroll?
            if (e.timeStamp > s0.lt) { s0.v = (cx - s0.lx) / (e.timeStamp - s0.lt); s0.lx = cx; s0.lt = e.timeStamp; }   // finger speed, px per ms
            if (s0.h) setDrag({ x: dx, anim: false });
          }}
          onTouchEnd={() => {
            const s0 = swipe.current; swipe.current = null;
            if (!s0?.h) return;
            const w = wrap.current?.clientWidth || 320;
            const dx = drag.x;
            // like Google Calendar: a third of the width, or a quick flick, changes the month; otherwise it springs back
            const flick = Math.abs(s0.v) > 0.5 && Math.abs(dx) > 40;
            if (Math.abs(dx) < w / 3 && !flick) { setDrag({ x: 0, anim: true }); setTimeout(() => setDrag({ x: 0, anim: false }), 260); return; }
            slide(dx > 0 || (flick && s0.v > 0) ? 1 : -1);   // right = the next month (its arrow is on the left), left = the previous
          }}
        >
          <div className="grid grid-cols-[repeat(7,minmax(0,1fr))] border-b border-gray-100 pb-2 text-center text-[11px] text-gray-500">
            {WEEK.map((w) => <span key={w}>{w}</span>)}
          </div>
          <div ref={wrap} className="grid flex-1 overflow-hidden">
            {renderGrid(next.y, next.m, -100)}
            {renderGrid(y, m, 0)}
            {renderGrid(prev.y, prev.m, 100)}
          </div>
        </div>

        <div role="group" aria-label="تصفية التقويم" className="flex flex-wrap justify-center gap-2">
          {[...KIND_ORDER, 'done'].map((k) => {
            const on = shown.has(k);
            const label = k === 'done' ? 'زيارة مسجلة' : KINDS[k].label;
            return (
              <button
                key={k} type="button" aria-pressed={on} onClick={() => toggleShown(k)}
                className={`flex min-h-11 items-center gap-2 rounded-full border-2 px-4 text-sm font-bold ${on ? 'border-navy bg-navy text-white' : 'border-gray-200 bg-white text-navy'}`}
              >
                {k === 'done'
                  ? <span className="flex h-4 w-4 items-center justify-center rounded-full bg-gold/40 text-navy"><Check className="h-3 w-3" strokeWidth={3.5} /></span>
                  : <span className={`h-3 w-3 rounded-full ${KINDS[k].dot}`} />}
                {label}
              </button>
            );
          })}
        </div>
      </main>

      {picked && (
        <BottomSheet
          label={`مواعيد ${dayTitle(py, pm - 1, pd)}`}
          title={
            <div className="text-right">
              <p className="text-lg">{dayTitle(py, pm - 1, pd)}</p>
              <p className="text-sm font-normal text-gray-500">{apptCount === 0 ? 'لا مواعيد' : apptCount === 1 ? 'موعد واحد' : apptCount === 2 ? 'موعدان' : `${ar(apptCount)} مواعيد`}</p>
            </div>
          }
          onClose={() => { setPicked(null); setSelecting(false); setSel(new Set()); if (location.state?.day) navigate('.', { replace: true, state: null }); }}
        >
          {(close) => (
            <div className="space-y-3 pb-2">
              <div role="tablist" className="flex flex-wrap gap-2">
                {[['all', 'الكل'], ...KIND_ORDER.map((k) => [k, KINDS[k].label]), ...(dayVisits.length ? [['done', 'زيارة مسجلة']] : [])].map(([k, label]) => (
                  <button
                    key={k} type="button" role="tab" aria-selected={f === k} onClick={() => setFilter(k)}
                    className={`flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-bold ${f === k ? 'border-gold bg-maroon text-white' : 'border-gray-300 bg-white text-navy'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {pickedAppts.length === 0 && pickedVisits.length === 0 && (
                <p className="py-6 text-center text-gray-500">لا توجد مواعيد في هذا اليوم</p>
              )}

              {selectable.length > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <SelectToggle on={selecting} label="تحديد للنسخ أو الحذف" onClick={() => { setSelecting((s) => !s); setSel(new Set()); }} />
                  {selecting && (
                    <button
                      type="button" onClick={() => setSel(selectedCount === selectable.length ? new Set() : new Set(selectable))}
                      className="text-sm font-bold text-maroon"
                    >
                      {selectedCount === selectable.length ? 'إلغاء تحديد الكل' : 'تحديد الكل'}
                    </button>
                  )}
                </div>
              )}

              <ul className="space-y-3">
                {pickedAppts.map((a) => {
                  const done = isDone(a);
                  const { label, pill } = KINDS[a.kind];
                  const fam = a.kind === 'visit' ? familyById.get(a.family_id) : null;
                  const name = a.kind === 'visit' ? `أسرة ${fam?.family_name || a.title || '—'}` : a.title || '—';
                  const sub = [a.kind === 'meeting' ? a.place : addressOf(a.family_id), a.note].filter(Boolean).join(' · ');
                  // a visit / communion / confession opens the family (the pencil edits the appointment); a meeting opens the appointment
                  const to = a.family_id && a.kind !== 'meeting' ? `/family/${a.family_id}` : `/agenda/${a.id}`;
                  // the tick: communion -> record it; the others -> done / not done (a visit I registered counts as done by itself)
                  const onTick = () => {
                    if (done) { if (a.status === 'done') markDone(a, false); } else if (PERSON_KINDS.includes(a.kind) && a.person_id) setRecording(a); else markDone(a, true);
                  };
                  return (
                    <li key={a.id} data-appt={a.kind} className={`flex items-center gap-3 rounded-2xl border p-3 shadow-sm ${selecting && sel.has(a.id) ? 'border-maroon bg-maroon/5' : 'border-gray-200 bg-white'}`}>
                      {selecting && (
                        <button type="button" role="checkbox" aria-checked={sel.has(a.id)} aria-label={`تحديد ${name}`} onClick={() => toggleSel(a.id)} className="shrink-0">
                          <TickBox checked={sel.has(a.id)} />
                        </button>
                      )}
                      <span className="flex w-[5.25rem] shrink-0 flex-col items-center gap-1 whitespace-nowrap border-l border-gray-200 pl-3">
                        <span className="font-bold text-navy">{timeLabel(a.starts_time) || '—'}</span>
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${pill}`}>{label}</span>
                      </span>
                      {selecting ? (
                        <button type="button" onClick={() => toggleSel(a.id)} className="min-w-0 flex-1 text-right">
                          <span className="block truncate text-lg font-bold text-navy">{name}</span>
                          {sub && <span className="block truncate text-sm text-gray-500">{sub}</span>}
                        </button>
                      ) : (
                        <Link to={to} state={{ from: picked, backBtn: a.kind !== 'meeting' ? 'مواعيدي' : undefined }} onClick={() => { remember(); close(); }} className="min-w-0 flex-1 text-right">
                          <span className={`block truncate text-lg font-bold text-navy ${done ? 'line-through decoration-2' : ''}`}>{name}</span>
                          {sub && <span className="block truncate text-sm text-gray-500">{sub}</span>}
                        </Link>
                      )}
                      {!selecting && <Link to={`/agenda/${a.id}`} state={{ from: picked }} onClick={close} aria-label="تعديل الموعد" className="shrink-0 p-1.5 text-gray-400"><Pencil className="h-4 w-4" /></Link>}
                      {!selecting && a.kind !== 'visit' && (
                        <button
                          type="button" onClick={onTick} data-tick-appt
                          aria-label={done ? 'تمّ' : a.kind === 'communion' ? 'تسجيل مناولة' : a.kind === 'confession' ? 'تسجيل اعتراف' : 'تعليم كمُنجز'}
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 ${done ? 'border-navy bg-navy text-white' : 'border-gray-300 bg-white text-gray-300'}`}
                        >
                          <Check className="h-5 w-5" strokeWidth={3} />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>

              {pickedVisits.length > 0 && (
                <section>
                  <h3 className="mb-2 text-sm font-bold text-gray-500">زيارات مسجلة</h3>
                  <ul className="space-y-3">
                    {pickedVisits.map((v) => {
                      const f = familyById.get(v.family_id);
                      const sub = [where(f), lookupLabel(v.status_id), v.notes].filter(Boolean).join(' · ');
                      return (
                        <li key={v.id} data-appt="visit-done" className={`rounded-2xl border shadow-sm ${selecting && sel.has(v.id) ? 'border-maroon bg-maroon/5' : 'border-gray-200 bg-white'}`}>
                          <Link
                            to={`/family/${v.family_id}`} state={{ backBtn: 'مواعيدي' }} className="flex items-center gap-3 p-3"
                            onClick={(e) => { if (selecting) { e.preventDefault(); toggleSel(v.id); } else { remember(); close(); } }}
                          >
                            {selecting && <span role="checkbox" aria-checked={sel.has(v.id)} aria-label={`تحديد أسرة ${f?.family_name || ''}`} className="shrink-0"><TickBox checked={sel.has(v.id)} /></span>}
                            <span className="flex w-[5.25rem] shrink-0 flex-col items-center gap-1 whitespace-nowrap border-l border-gray-200 pl-3">
                              <span className="font-bold text-navy">{visitTime(v.created_at) || <Clock className="h-4 w-4 text-gray-400" />}</span>
                              <span className="rounded-full bg-gold/25 px-2.5 py-0.5 text-xs font-bold text-amber-800">مسجلة</span>
                            </span>
                            <span className="min-w-0 flex-1 text-right">
                              <span className="block truncate text-lg font-bold text-navy">أسرة {f?.family_name || '—'}</span>
                              {sub && <span className="block truncate text-sm text-gray-500">{sub}</span>}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              {selecting ? (
                <div className="sticky bottom-0 z-10 -mx-3 -mb-2 space-y-2 border-t border-gray-200 bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
                  <div className="flex gap-2">
                    <button
                      type="button" disabled={selectedCount === 0} onClick={copySelected}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-navy p-3.5 font-bold text-white disabled:bg-gray-300"
                    >
                      {copied ? <Check className="h-5 w-5" strokeWidth={3} /> : <Copy className="h-5 w-5" />}{copied ? 'تم النسخ' : selectedCount ? `نسخ (${ar(selectedCount)})` : 'اختر للنسخ'}
                    </button>
                    <button
                      type="button" disabled={selectedIds.length === 0 || deleting} onClick={deleteSelected}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-700 p-3.5 font-bold text-white disabled:bg-gray-300"
                    >
                      <Trash2 className="h-5 w-5" />{selectedIds.length ? `حذف (${ar(selectedIds.length)})` : 'حذف'}
                    </button>
                  </div>
                  {selectedCount > selectedIds.length && <p className="text-center text-xs text-gray-500">الزيارات المسجلة تُنسخ فقط، ولا تُحذف من هنا</p>}
                </div>
              ) : (
                <Link to={addUrl(picked)} state={{ from: picked }} onClick={close} className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-maroon bg-white p-3.5 font-bold text-maroon">
                  <Plus className="h-5 w-5" />إضافة موعد
                </Link>
              )}
            </div>
          )}
        </BottomSheet>
      )}

      {recording && (
        <RecordSheet
          person={{ id: recording.person_id, name: recording.title || '', priestId: data.people.find((p) => p.id === recording.person_id)?.confessor_id || '' }}
          priests={priestsOf(data.lookup_values)}
          kind={recording.kind}
          onClose={() => setRecording(null)}
          onSaved={() => markDone(recording, true)}
        />
      )}
    </div>
  );
}
