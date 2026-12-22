import { MoreHorizontal, Plus, X } from 'lucide-react';
import { lookupsFor, lookupLabel, personFormDefault, personPhones, LOOKUP, OTHER, confessorNames } from '../../data.js';
import { CALL_STATUSES, callStatusOf, TONE } from '../outcomes.js';
import { timeOf, dayOf, todayKey } from '../callApi.js';

const cell = 'border border-gray-200 p-0 align-middle';
const input = 'w-full min-w-[7rem] bg-white px-2 py-2 text-sm outline-none focus:ring-2 focus:ring-gold focus:ring-inset';
const text = 'px-3 py-2 text-sm whitespace-nowrap';

// «الأفراد» as a spreadsheet: read-only until the pencil is pressed, then every cell is an input (like react-bootstrap-table's cell edit).
// The call-status column always works: it is the thing the caller changes while she is on the phone.
//   rows = [{ id, person|null, isNew }], get(row, key) / set(row, key, value) read & change the draft,
//   onStatus(person, key) saves the call status at once, onDetails(person) opens the full form.
export default function FamilyMembersTable({ rows, lookups, editing, get, set, onStatus, onDetails, onAdd, onRemoveNew }) {
  const relations = lookupsFor(lookups, LOOKUP.relation);
  const statuses = lookupsFor(lookups, LOOKUP.personStatus);
  const maritals = lookupsFor(lookups, LOOKUP.marital);
  const confessors = lookupsFor(lookups, LOOKUP.confessor);
  const labelOf = (id, gender) => { const l = lookups.find((x) => x.id === id); return l ? lookupLabel(l, gender) : ''; };
  const GENDERS = { male: 'ذكر', female: 'أنثى' };

  const sel = (row, key, options, extra = null) => (
    <select value={get(row, key)} onChange={(e) => set(row, key, e.target.value)} className={input}>
      <option value="">—</option>
      {options.map((o) => <option key={o.id} value={o.id}>{lookupLabel(o, get(row, 'gender'))}</option>)}
      {extra}
    </select>
  );
  const txt = (row, key, props = {}) => <input type="text" value={get(row, key)} onChange={(e) => set(row, key, e.target.value)} className={input} {...props} />;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[78rem] border-collapse text-right">
        <thead className="bg-gray-100 text-navy text-sm">
          <tr>
            <th className="sticky right-0 z-10 w-10 border border-gray-200 bg-gray-100 p-2">#</th>
            <th className="border border-gray-200 p-2 whitespace-nowrap min-w-[11rem]">الاسم</th>
            <th className="border border-gray-200 p-2 whitespace-nowrap bg-gold/20">حالة الاتصال</th>
            {['صلة القرابة', 'النوع', 'الحالة', 'الحالة الاجتماعية', 'الوظيفة', 'تاريخ الميلاد', 'أب الاعتراف', 'رقم العضوية', 'الموبايل', 'موبايل آخر', 'ملاحظات'].map((h) => (
              <th key={h} className="border border-gray-200 p-2 whitespace-nowrap">{h}</th>
            ))}
            <th className="w-10 border border-gray-200 p-2" />
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const p = row.person;
            const st = callStatusOf(p?.extra?.call_status);
            const gender = get(row, 'gender');
            const STATUS = (
                  <td className={`${cell} bg-gold/10`}>
                    {p ? (
                      <div className="px-1 py-1">
                        <select
                          aria-label={`حالة الاتصال — ${p.full_name}`} value={p.extra?.call_status || ''} onChange={(e) => onStatus(p, e.target.value)}
                          className={`w-full min-w-[10rem] rounded-lg border-0 px-2 py-2 text-sm font-bold outline-none focus:ring-2 focus:ring-gold ${st ? TONE[st.tone].chip : 'bg-white text-gray-500'}`}
                        >
                          <option value="">لم يتم الاتصال</option>
                          {CALL_STATUSES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                        </select>
                        {p.extra?.call_status_at && (
                          <p className="px-1 pt-0.5 text-[11px] text-gray-500">{p.extra.call_status_at.slice(0, 10) === todayKey() ? 'اليوم' : dayOf(p.extra.call_status_at)} · {timeOf(p.extra.call_status_at)}</p>
                        )}
                      </div>
                    ) : <span className={`${text} text-gray-400`}>بعد الحفظ</span>}
                  </td>
            );
            return (
              <tr key={row.id} className={row.isNew ? 'bg-green-50/60' : 'odd:bg-white even:bg-gray-50/50'}>
                <td className="sticky right-0 z-10 border border-gray-200 bg-inherit p-2 text-center text-xs text-gray-500">{i + 1}</td>
                {editing ? (
                  <>
                    <td className={cell}>{txt(row, 'full_name', { placeholder: 'الاسم', 'aria-label': 'الاسم', className: `${input} min-w-[11rem] font-bold` })}</td>
                    {STATUS}
                    <td className={cell}>{sel(row, 'relation_id', relations, get(row, 'relation_id') === OTHER ? <option value={OTHER}>{get(row, 'relation_other') || 'آخر'}</option> : null)}</td>
                    <td className={cell}>
                      <select value={gender} onChange={(e) => set(row, 'gender', e.target.value)} className={input}><option value="">—</option><option value="male">ذكر</option><option value="female">أنثى</option></select>
                    </td>
                    <td className={cell}>{sel(row, 'status_id', statuses)}</td>
                    <td className={cell}>{sel(row, 'marital_status_id', maritals)}</td>
                    <td className={cell}>{txt(row, 'job')}</td>
                    <td className={cell}><input type="date" value={get(row, 'birth_date')} onChange={(e) => set(row, 'birth_date', e.target.value)} className={input} /></td>
                    <td className={cell}>{sel(row, 'confessor_id', confessors, get(row, 'confessor_id') === OTHER ? <option value={OTHER}>{get(row, 'confessor_other') || 'آخر'}</option> : null)}</td>
                    <td className={cell}>{txt(row, 'membership_no', { dir: 'ltr' })}</td>
                    <td className={cell}>{txt(row, 'phone', { dir: 'ltr', inputMode: 'tel', 'aria-label': 'الموبايل' })}</td>
                    <td className={cell}>{txt(row, 'phone2', { dir: 'ltr', inputMode: 'tel', 'aria-label': 'موبايل آخر' })}</td>
                    <td className={cell}>{txt(row, 'notes', { 'aria-label': 'ملاحظات' })}</td>
                  </>
                ) : (
                  <>
                    <td className={`${cell} ${text} font-bold text-navy`}>{p.full_name}</td>
                    {STATUS}
                    <td className={`${cell} ${text}`}>{labelOf(p.relation_id, p.gender) || p.extra?.relation_other || '—'}</td>
                    <td className={`${cell} ${text}`}>{GENDERS[p.gender] || '—'}</td>
                    <td className={`${cell} ${text}`}>{labelOf(p.status_id, p.gender) || '—'}</td>
                    <td className={`${cell} ${text}`}>{labelOf(p.marital_status_id, p.gender) || '—'}</td>
                    <td className={`${cell} ${text}`}>{p.job || '—'}</td>
                    <td className={`${cell} ${text}`}>{p.birth_date || '—'}</td>
                    <td className={`${cell} ${text}`}>{confessorNames(p, lookups).join('، ') || '—'}</td>
                    <td className={`${cell} ${text}`} dir="ltr">{personFormDefault(p, 'membership_no') || '—'}</td>
                    <td className={`${cell} ${text}`} dir="ltr">{personPhones(p)[0] ? <a href={`tel:${personPhones(p)[0]}`} className="text-navy underline">{personPhones(p)[0]}</a> : '—'}</td>
                    <td className={`${cell} ${text}`} dir="ltr">{personPhones(p)[1] ? <a href={`tel:${personPhones(p)[1]}`} className="text-navy underline">{personPhones(p)[1]}</a> : '—'}</td>
                    <td className={`${cell} ${text} whitespace-normal min-w-[9rem]`}>{personFormDefault(p, 'notes') || '—'}</td>
                  </>
                )}
                <td className={`${cell} text-center`}>
                  {row.isNew ? (
                    <button type="button" onClick={() => onRemoveNew(row.id)} aria-label="حذف الصف" className="p-2 text-red-700"><X className="h-4 w-4" /></button>
                  ) : (
                    <button type="button" onClick={() => onDetails(p)} aria-label={`كل بيانات ${p.full_name}`} title="كل البيانات" className="p-2 text-gray-500 hover:text-maroon"><MoreHorizontal className="h-4 w-4" /></button>
                  )}
                </td>
              </tr>
            );
          })}
          {rows.length === 0 && <tr><td colSpan={15} className="p-6 text-center text-gray-500">لا يوجد أفراد مسجلون لهذه الأسرة</td></tr>}
        </tbody>
      </table>
      {editing && (
        <button type="button" onClick={onAdd} className="m-3 flex items-center gap-2 rounded-xl border-2 border-dashed border-gray-300 px-4 py-2 font-bold text-navy hover:border-gold">
          <Plus className="h-4 w-4" /> إضافة فرد
        </button>
      )}
    </div>
  );
}
