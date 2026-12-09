import { ArrowLeftRight, Trash2 } from 'lucide-react';
import { arNum } from '../useSelection.js';

// The bar above the bottom nav while a list is in select mode: how many are ticked, tick all, move (and delete, for admins
// who switched the delete mode on). Each action shows only when its handler is given.
export default function SelectionBar({ count, total, onAll, onNone, onMove, onDelete, noun }) {
  const all = count === total && total > 0;
  return (
    <div
      className="fixed inset-x-0 z-40 mx-auto flex max-w-md items-center gap-2 border-t border-gold/40 bg-white px-3 py-2 shadow-[0_-4px_14px_rgba(0,0,0,0.1)]"
      style={{ bottom: 'calc(68px + env(safe-area-inset-bottom))' }}
    >
      <button type="button" onClick={all ? onNone : onAll} className="shrink-0 rounded-xl border border-navy/20 px-3 py-2.5 text-sm font-bold text-navy">
        {all ? 'إلغاء التحديد' : 'تحديد الكل'}
      </button>
      {onMove && (
        <button
          type="button"
          disabled={count === 0}
          onClick={onMove}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-maroon px-3 py-2.5 font-bold text-white disabled:opacity-40"
        >
          <ArrowLeftRight className="h-5 w-5 text-gold" />
          {count === 0 ? `اختر ${noun} للنقل` : `نقل (${arNum(count)})`}
        </button>
      )}
      {onDelete && (
        <button
          type="button"
          disabled={count === 0}
          onClick={onDelete}
          aria-label="حذف المحدد"
          className={`flex items-center justify-center gap-2 rounded-xl bg-red-600 px-3 py-2.5 font-bold text-white disabled:opacity-40 ${onMove ? 'shrink-0' : 'flex-1'}`}
        >
          <Trash2 className="h-5 w-5" />
          {onMove ? (count > 0 ? `(${arNum(count)})` : '') : count === 0 ? `اختر ${noun} للحذف` : `حذف (${arNum(count)})`}
        </button>
      )}
    </div>
  );
}
