import { useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import BottomSheet from './BottomSheet.jsx';
import { inputClass } from '../data.js';

const CHIP = 'px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap border';

// One search bar for a list page: the text box + a single «تصفية» button that holds every filter (where to look, period,
// dates). Active filters show as small removable chips under the bar, so nothing is hidden and nothing crowds the page.
// groups: [{ key, title, options: [{key,label}], value, onChange, initial }]   range: { show, from, to, setFrom, setTo }
export default function FilterBar({ q, onQ, placeholder, groups, range }) {
  const [open, setOpen] = useState(false);
  const active = groups.filter((g) => g.value !== g.initial);
  const labelOf = (g) => g.options.find((o) => o.key === g.value)?.label;
  const reset = () => groups.forEach((g) => g.onChange(g.initial));

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <label className="flex flex-1 min-w-0 items-center gap-2 bg-white border rounded-2xl px-3">
          <Search className="w-5 h-5 text-gray-400 shrink-0" />
          <input value={q} onChange={(e) => onQ(e.target.value)} placeholder={placeholder} aria-label="بحث في القائمة" className="flex-1 min-w-0 p-3 outline-none bg-transparent text-sm" />
          {q && (
            <button type="button" aria-label="مسح البحث" onClick={() => onQ('')} className="h-8 w-8 shrink-0 rounded-full bg-gray-200 flex items-center justify-center">
              <X className="w-4 h-4 text-gray-600" />
            </button>
          )}
        </label>
        <button type="button" aria-label="تصفية" onClick={() => setOpen(true)} className={`relative h-12 w-12 shrink-0 rounded-2xl border flex items-center justify-center ${active.length ? 'bg-navy border-navy text-white' : 'bg-white text-navy'}`}>
          <SlidersHorizontal className="w-5 h-5" />
          {active.length > 0 && <span className="absolute -top-1.5 -left-1.5 h-5 min-w-5 px-1 rounded-full bg-maroon text-white text-xs font-bold flex items-center justify-center">{active.length}</span>}
        </button>
      </div>

      {active.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {active.map((g) => (
            <button key={g.key} type="button" onClick={() => g.onChange(g.initial)} className="flex items-center gap-1.5 rounded-full bg-gold/20 text-maroon px-3 py-1.5 text-sm font-bold whitespace-nowrap">
              {g.title}: {labelOf(g)} <X className="w-3.5 h-3.5" />
            </button>
          ))}
        </div>
      )}

      {open && (
        <BottomSheet title="تصفية" onClose={() => setOpen(false)}>
          {(close) => (
            <div className="space-y-5 pb-2">
              {groups.map((g) => (
                <div key={g.key}>
                  <p className="text-sm font-extrabold text-navy mb-2">{g.title}</p>
                  <div className="flex flex-wrap gap-2">
                    {g.options.map((o) => (
                      <button key={o.key} type="button" onClick={() => g.onChange(o.key)} className={`${CHIP} ${g.value === o.key ? 'bg-navy text-white border-navy' : 'bg-white text-navy border-gray-300'}`}>{o.label}</button>
                    ))}
                  </div>
                </div>
              ))}
              {range?.show && (
                <div className="grid grid-cols-2 gap-3">
                  <label className="block"><span className="block text-sm font-bold text-navy mb-1">من</span><input type="date" value={range.from} max={range.to || undefined} onChange={(e) => range.setFrom(e.target.value)} className={inputClass} /></label>
                  <label className="block"><span className="block text-sm font-bold text-navy mb-1">إلى</span><input type="date" value={range.to} min={range.from || undefined} onChange={(e) => range.setTo(e.target.value)} className={inputClass} /></label>
                </div>
              )}
              <div className="flex gap-2">
                <button type="button" onClick={close} className="flex-1 rounded-xl bg-maroon text-white font-bold p-3">عرض النتائج</button>
                <button type="button" onClick={reset} disabled={!active.length} className="rounded-xl border border-gray-300 px-5 font-bold text-navy disabled:opacity-40">إعادة ضبط</button>
              </div>
            </div>
          )}
        </BottomSheet>
      )}
    </div>
  );
}
