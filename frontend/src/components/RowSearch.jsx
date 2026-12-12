import { Search, X } from 'lucide-react';
import { SCOPES } from '../rowSearch.js';

const CHIP = 'px-3.5 py-1.5 rounded-full text-sm font-bold whitespace-nowrap border';

// the search bar of a list page: typing filters the cards right there; the chips choose where to look
export default function RowSearch({ value, onChange, scope, onScope, placeholder }) {
  return (
    <div className="space-y-2">
      <label className="flex items-center gap-2 bg-white border rounded-2xl px-3">
        <Search className="w-5 h-5 text-gray-400 shrink-0" />
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label="بحث"
          className="flex-1 p-3 outline-none bg-transparent text-sm"
        />
        {value && (
          <button type="button" aria-label="مسح البحث" onClick={() => onChange('')} className="h-8 w-8 shrink-0 rounded-full bg-gray-200 flex items-center justify-center">
            <X className="w-4 h-4 text-gray-600" />
          </button>
        )}
      </label>
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="نطاق البحث">
        {SCOPES.map((s) => (
          <button key={s.key} type="button" onClick={() => onScope(s.key)} className={`${CHIP} ${scope === s.key ? 'bg-maroon text-white border-maroon' : 'bg-white text-maroon border-maroon/30'}`}>{s.label}</button>
        ))}
      </div>
    </div>
  );
}
