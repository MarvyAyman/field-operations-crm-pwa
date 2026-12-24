import { Link } from 'react-router-dom';
import { outcomeOf, TONE } from '../outcomes.js';
import { timeOf } from '../callApi.js';

// A table of call_logs rows.  familyName(id) -> name.  showDay adds the date column.
export default function CallTable({ rows, familyName, showCaller = false, showDay = false, backTo = null, linkFamily = true }) {
  if (rows.length === 0) return <p className="p-6 text-center text-gray-500">لا توجد اتصالات بعد</p>;
  return (
    <div className="overflow-x-auto"><table className="w-full min-w-[34rem] text-right">
      <thead className="bg-gray-100 text-navy">
        <tr>
          <th className="p-3">الوقت</th>
          <th className="p-3">الأسرة</th>
          <th className="p-3">النتيجة</th>
          <th className="p-3">ملاحظة</th>
          {showCaller && <th className="p-3">الموظف</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const o = outcomeOf(r.outcome);
          return (
            <tr key={r.id} className="border-t border-gray-100">
              <td className="p-3 whitespace-nowrap">{showDay ? `${new Date(r.created_at).toLocaleDateString('ar-EG')} — ` : ''}{timeOf(r.created_at)}</td>
              <td className="p-3 font-bold">{r.family_id && linkFamily ? <Link to={`/desk/family/${r.family_id}`} state={backTo} className="text-navy underline decoration-gold decoration-2 underline-offset-4 hover:text-maroon">{familyName(r.family_id)}</Link> : familyName(r.family_id)}</td>
              <td className="p-3"><span className={`rounded-full px-3 py-1 text-sm font-bold ${TONE[o?.tone ?? 'slate'].chip}`}>{o?.label ?? r.outcome}</span></td>
              <td className="p-3 text-gray-700">{r.note || (r.callback_on ? `الموعد: ${r.callback_on}` : '—')}</td>
              {showCaller && <td className="p-3">{r.created_by_name}</td>}
            </tr>
          );
        })}
      </tbody>
    </table></div>
  );
}
