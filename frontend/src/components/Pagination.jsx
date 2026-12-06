import { ChevronLeft, ChevronRight } from 'lucide-react';

const ar = (n) => Number(n).toLocaleString('ar-EG', { useGrouping: false });

// ‹  1  2  3  ›   — at most 3 numbered buttons, the window follows the current page
export default function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;
  const first = Math.min(Math.max(1, page - 1), Math.max(1, pages - 2));
  const numbers = Array.from({ length: Math.min(3, pages) }, (_, i) => first + i);
  const box = 'flex h-11 min-w-11 items-center justify-center rounded-xl border text-base font-bold';
  return (
    <nav aria-label="الصفحات" className="flex items-center justify-center gap-2 pt-2" dir="rtl">
      <button type="button" aria-label="الصفحة السابقة" disabled={page <= 1} onClick={() => onChange(page - 1)} className={`${box} border-gray-300 bg-white text-navy disabled:opacity-30`}>
        <ChevronRight className="h-5 w-5" />
      </button>
      {numbers.map((n) => (
        <button
          key={n} type="button" aria-label={`صفحة ${ar(n)}`} aria-current={n === page ? 'page' : undefined} onClick={() => onChange(n)}
          className={`${box} ${n === page ? 'border-maroon bg-maroon text-white' : 'border-gray-300 bg-white text-navy'}`}
        >
          {ar(n)}
        </button>
      ))}
      <button type="button" aria-label="الصفحة التالية" disabled={page >= pages} onClick={() => onChange(page + 1)} className={`${box} border-gray-300 bg-white text-navy disabled:opacity-30`}>
        <ChevronLeft className="h-5 w-5" />
      </button>
    </nav>
  );
}
