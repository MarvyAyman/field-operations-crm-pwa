import { Plus } from 'lucide-react';

// The same top bar for the main tabs (المتناولون / مواعيدي / سجل الاعتراف): title and subtitle at the far right,
// the actions at the left, always the same size and place.
export const HEADER_BUTTON = 'flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-gold bg-maroon px-3.5 text-[13px] font-bold text-white disabled:opacity-60';

export function AddButton({ label, onClick }) {
  return (
    <button type="button" onClick={onClick} className={HEADER_BUTTON}>
      <Plus className="h-4 w-4 text-gold" strokeWidth={3} />{label}
    </button>
  );
}

export default function TabHeader({ title, subtitle, children }) {
  return (
    <header className="bg-navy text-white px-5 pt-5 pb-5 rounded-b-3xl border-b-4 border-gold shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 text-right">
          <h1 className="whitespace-nowrap text-xl font-bold">{title}</h1>
          {subtitle && <p className="mt-1 whitespace-nowrap text-[13px] text-white/80">{subtitle}</p>}
        </div>
        {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
      </div>
    </header>
  );
}
