import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, Check, CheckCircle2, Copy, Phone, RotateCcw } from 'lucide-react';
import { fmtDate } from '../confession/confessors.js';
import { reasonLabel } from './members.js';

const SWIPE = 90;   // px to pull before the archive sheet opens

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); } catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }
}

// the number copies on tap; only the icon turns into a check (no text)
function PhoneCopy({ phone }) {
  const [done, setDone] = useState(false);
  if (!phone) return <p className="text-sm text-gray-400">لا يوجد رقم</p>;
  const copy = async () => { await copyText(phone); setDone(true); setTimeout(() => setDone(false), 1500); };
  return (
    <button type="button" onClick={copy} dir="ltr" aria-label={`نسخ الرقم ${phone}`} className="inline-flex items-center gap-2 rounded-lg bg-gray-100 active:bg-gray-200 px-3 py-2 text-sm text-gray-700">
      {phone}
      {done ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4 text-gray-500" />}
    </button>
  );
}

// One person of the list. Swipe the card left or right to archive (the page opens the reason sheet).
export default function CommunionCard({ row, me, onRecord, onHistory, onArchive, onRestore }) {
  const [dx, setDx] = useState(0);
  const start = useRef(null);
  const swipeable = !row.archived;

  const down = (e) => { if (swipeable) start.current = { x: e.clientX, y: e.clientY, on: false }; };
  const move = (e) => {
    const s = start.current;
    if (!s) return;
    const mx = e.clientX - s.x;
    if (!s.on) {
      if (Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(e.clientY - s.y) * 1.5) { s.on = true; e.currentTarget.setPointerCapture?.(e.pointerId); } else return;
    }
    setDx(mx);
  };
  const up = () => {
    const far = Math.abs(dx) >= SWIPE;
    start.current = null;
    setDx(0);
    if (far) onArchive(row);
  };

  const lastEvent = row.events[0];
  const by = lastEvent && (lastEvent.created_by_name || ((lastEvent._pending || lastEvent.created_by === me.id) ? me.name : ''));

  return (
    <li className="relative overflow-hidden rounded-2xl">
      {swipeable && (
        <div className="absolute inset-0 bg-navy flex items-center justify-between px-8 text-white font-bold" aria-hidden="true">
          <span className={`flex flex-col items-center gap-1 ${dx < 0 ? 'opacity-100' : 'opacity-0'}`}><Archive className="w-6 h-6 text-gold" /> أرشفة</span>
          <span className={`flex flex-col items-center gap-1 ${dx > 0 ? 'opacity-100' : 'opacity-0'}`}><Archive className="w-6 h-6 text-gold" /> أرشفة</span>
        </div>
      )}
      <div
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        style={{ transform: `translateX(${dx}px)`, transition: dx ? 'none' : 'transform 0.2s', touchAction: 'pan-y' }}
        className="relative bg-white rounded-2xl border border-gold/30 shadow-sm"
      >
        <div className="flex">
        <div className="flex-1 min-w-0 p-4 pb-3 space-y-2">
          {row.person?.family_id ? (
            <Link to={`/family/${row.person.family_id}`} state={{ backBtn: 'المتناولون' }} className="block space-y-2" aria-label={`فتح أسرة ${row.name}`}>
              <span className="block text-xl font-extrabold text-navy leading-snug">{row.name}</span>
              {row.where && <span className="block text-sm text-gray-500">{row.where}</span>}
            </Link>
          ) : (
            <>
              <p className="text-xl font-extrabold text-navy leading-snug">{row.name}</p>
              {row.where && <p className="text-sm text-gray-500">{row.where}</p>}
            </>
          )}
          <PhoneCopy phone={row.phone} />
        </div>

        <div className="w-[38%] shrink-0 border-r border-gray-200 p-3 my-3 space-y-1.5 text-right">
          {row.archived ? (
            <>
              <p className="text-xs text-gray-500">سبب الأرشفة</p>
              <p className="font-extrabold text-navy">{reasonLabel(row.reason) || '—'}</p>
              {row.archivedOn && <p className="text-xs text-gray-500">{fmtDate(row.archivedOn)}</p>}
            </>
          ) : (
            <>
              <p className="text-xs text-gray-500">آخر مناولة</p>
              <p className={`font-extrabold ${row.last ? 'text-lg text-navy' : 'text-sm text-gray-400'}`}>{row.last ? fmtDate(row.last) : 'لم يتناول بعد'}</p>
              {by && <p className="text-xs text-gray-500">سجّلها {by}</p>}
            </>
          )}
          {row.note && <p className="rounded-lg bg-cream px-2 py-1.5 text-xs text-gray-700">{row.note}</p>}
          <button type="button" onClick={() => onHistory(row)} className="text-sm font-bold text-maroon">عرض السجل ←</button>
        </div>
        </div>
        <div className="px-4 pb-4">
          {row.archived ? (
            <button type="button" onClick={() => onRestore(row)} className="flex items-center gap-2 rounded-xl border border-navy/30 px-4 py-2.5 font-bold text-navy">
              <RotateCcw className="w-4 h-4" /> استرجاع للقائمة
            </button>
          ) : (
            <div className="flex gap-2">
              {row.phone && (
                <a href={`tel:${row.phone}`} aria-label="اتصال" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gold bg-cream text-maroon"><Phone className="w-5 h-5" /></a>
              )}
              <button type="button" onClick={() => onRecord(row)} className="flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-maroon px-4 text-sm font-bold text-white">
                <CheckCircle2 className="w-4 h-4 text-gold" /> تسجيل مناولة
              </button>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}
