import { MoreHorizontal, Plus, X } from 'lucide-react';
import { lookupsFor, lookupLabel, personFormDefault, personPhones, LOOKUP, OTHER, confessorNames } from '../../data.js';
import { CALL_STATUSES, callStatusOf, TONE } from '../outcomes.js';
import { timeOf, dayOf, todayKey } from '../callApi.js';

const cell = 'border border-gray-200 p-0 align-middle';
const input = 'w-full min-w-[7rem] bg-transparent px-2 py-2 text-sm outline-none focus:ring-2 focus:ring-gold focus:ring-inset';
const text = 'px-3 py-2 text-sm whitespace-nowrap';
const NONE = 'لا يوجد';
const GENDERS = { male: 'ذكر', female: 'أنثى' };
// where the call status of each number is kept in people.extra (the first number's key is the old one, so earlier calls stay)
const SLOTS = [{ n: 1, key: 'call_status', at: 'call_status_at' }, { n: 2, key: 'call_status2', at: 'call_status2_at' }];

// «الأفراد» as a spreadsheet: read-only until the pencil is pressed, then every cell is an input (like react-bootstrap-table's cell edit).
// Order: الاسم (frozen) · الحالة · الموبايل · حالة اتصاله · موبايل آخر · حالة اتصاله · then the rest.
// The two call-status columns always work: they are what the caller changes while she is on the phone.
//   rows = [{ id, person|null, isNew }], get(row, key) / set(row, key, value) read & change the draft,
//   onStatus(person, slot, key) saves a call status at once, onDetails(person) opens the full form.
export default function FamilyMembersTable({ rows, lookups, editing, get, set, onStatus, onDetails, onAdd, onRemoveNew }) {
  const relations = lookupsFor(lookups, LOOKUP.relation);
  const statuses = lookupsFor(lookups, LOOKUP.personStatus);
  const maritals = lookupsFor(lookups, LOOKUP.marital);
  const confessors = lookupsFor(lookups, LOOKUP.confessor);
  const labelOf = (id, gender) => { const l = lookups.find((x) => x.id === id); return l ? lookupLabel(l, gender) : ''; };

  const sel = (row, key, options, emptyLabel = '—') => (
    <select value={get(row, key)} onChange={(e) => set(row, key, e.target.value)} className={input}>
      <option value="">{emptyLabel}</option>
      {options.map((o) => <option key={o.id} value={o.id}>{lookupLabel(o, get(row, 'gender'))}</option>)}
    </select>
  );
  const txt = (row, key, props = {}) => <input type="text" value={get(row, key)} onChange={(e) => set(row, key, e.target.value)} className={input} {...props} />;

  // the relation: a list with «آخر» — choosing it opens a box to type the kind of relation
  const relationCell = (row) => (
    <div>
      <select value={get(row, 'relation_id')} onChange={(e) => set(row, 'relation_id', e.target.value)} className={input}>
        <option value="">—</option>
        {relations.map((o) => <option key={o.id} value={o.id}>{lookupLabel(o, get(row, 'gender'))}</option>)}
        <option value={OTHER}>آخر ...</option>
      </select>
      {get(row, 'relation_id') === OTHER && (
        <input type="text" aria-label="نوع صلة القرابة" placeholder="اكتب صلة القرابة" value={get(row, 'relation_other')} onChange={(e) => set(row, 'relation_other', e.target.value)} className={`${input} border-t border-gray-200`} />
      )}
    </div>
  );

  // confession priests: one or more; the first is the person's main priest, the rest go to «more»
  const confessorCell = (row) => {
    const entries = [{ v: get(row, 'confessor_id'), other: get(row, 'confessor_other') }, ...(get(row, 'confessor_more') || [])];
    const write = (list) => {
      set(row, 'confessor_id', list[0]?.v || '');
      set(row, 'confessor_other', list[0]?.v === OTHER ? list[0].other : '');
      set(row, 'confessor_more', list.slice(1));
    };
    const change = (i, patch) => write(entries.map((e, j) => (j === i ? { ...e, ...patch } : e)));
    return (
      <div className="min-w-[11rem]">
        {entries.map((e, i) => (
          <div key={i} className={i ? 'border-t border-gray-200' : ''}>
            <div className="flex items-center">
              <select aria-label={i ? `أب اعتراف آخر ${i + 1}` : 'أب الاعتراف'} value={e.v} onChange={(ev) => change(i, { v: ev.target.value, other: '' })} className={input}>
                <option value="">{NONE}</option>
                {confessors.map((o) => <option key={o.id} value={o.id}>{lookupLabel(o, get(row, 'gender'))}</option>)}
                <option value={OTHER}>آخر ...</option>
              </select>
              {i > 0 && <button type="button" aria-label="حذف أب الاعتراف" onClick={() => write(entries.filter((_, j) => j !== i))} className="px-2 text-red-700"><X className="h-4 w-4" /></button>}
            </div>
            {e.v === OTHER && <input type="text" aria-label="اسم أب الاعتراف" placeholder="اكتب اسم أب الاعتراف" value={e.other} onChange={(ev) => change(i, { other: ev.target.value })} className={`${input} border-t border-gray-200`} />}
          </div>
        ))}
        <button type="button" onClick={() => write([...entries, { v: '', other: '' }])} className="flex w-full items-center gap-1 border-t border-dashed border-gray-300 px-2 py-1.5 text-xs font-bold text-navy hover:bg-gray-50">
          <Plus className="h-3.5 w-3.5" /> أب اعتراف آخر
        </button>
      </div>
    );
  };

  // the call status of one number: disabled while there is no number to call
  const statusCell = (p, slot, number) => {
    const st = callStatusOf(p?.extra?.[slot.key]);
    const at = p?.extra?.[slot.at];
    if (!p) return <span className={`${text} text-gray-400`}>بعد الحفظ</span>;
    if (!number) return <span className={`${text} text-gray-300`}>—</span>;
    return (
      <div className="px-1 py-1">
        <select
          aria-label={`حالة الاتصال ${slot.n === 1 ? 'بالموبايل' : 'بالموبايل الآخر'} — ${p.full_name}`} value={p.extra?.[slot.key] || ''} onChange={(e) => onStatus(p, slot.n, e.target.value)}
          className={`w-full min-w-[10rem] rounded-lg border-0 px-2 py-2 text-sm font-bold outline-none focus:ring-2 focus:ring-gold ${st ? TONE[st.tone].chip : 'bg-white text-gray-500'}`}
        >
          <option value="">لم يتم الاتصال</option>
          {CALL_STATUSES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
        {at && <p className="px-1 pt-0.5 text-[11px] text-gray-500">{at.slice(0, 10) === todayKey() ? 'اليوم' : dayOf(at)} · {timeOf(at)}</p>}
      </div>
    );
  };

  const phoneLink = (n) => (n ? <a href={`tel:${n}`} className="underline">{n}</a> : '—');
  const HEAD = 'border border-gray-200 p-2 whitespace-nowrap';

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[88rem] border-separate border-spacing-0 text-right">
        <thead className="text-sm text-navy">
          <tr>
            <th className={`${HEAD} sticky right-0 z-20 min-w-[12rem] bg-gray-100`}>الاسم</th>
            <th className={`${HEAD} bg-gray-100`}>الحالة</th>
            <th className={`${HEAD} bg-gray-100`}>الموبايل</th>
            <th className={`${HEAD} bg-gold/30`}>حالة الاتصال</th>
            <th className={`${HEAD} bg-gray-100`}>موبايل آخر</th>
            <th className={`${HEAD} bg-gold/30`}>حالة الاتصال</th>
            {['صلة القرابة', 'النوع', 'الحالة الاجتماعية', 'الوظيفة', 'تاريخ الميلاد', 'أب الاعتراف', 'ملاحظات'].map((h) => <th key={h} className={`${HEAD} bg-gray-100`}>{h}</th>)}
            <th className={`${HEAD} w-10 bg-gray-100`} />
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const p = row.person;
            const gender = get(row, 'gender');
            const deceased = /نيح/.test(labelOf(get(row, 'status_id'), gender));      // متنيح / متنيحة: the whole row in red
            const tone = deceased ? 'text-red-700' : 'text-navy';
            const bg = row.isNew ? 'bg-green-50' : 'bg-white';
            const [n1, n2] = editing ? [get(row, 'phone'), get(row, 'phone2')] : (p ? personPhones(p) : ['', '']);
            const base = `${cell} ${bg} ${deceased ? 'text-red-700' : ''}`;
            return (
              <tr key={row.id}>
                <td className={`${base} sticky right-0 z-10 min-w-[12rem] shadow-[-2px_0_0_0_rgba(0,0,0,0.06)]`}>
                  {editing
                    ? txt(row, 'full_name', { placeholder: 'الاسم', 'aria-label': 'الاسم', className: `${input} font-bold ${tone}` })
                    : <span className={`${text} block font-bold ${tone}`}>{p.full_name}{deceased ? ' (متنيح)' : ''}</span>}
                </td>
                <td className={base}>{editing ? sel(row, 'status_id', statuses) : <span className={`${text} block ${deceased ? 'font-bold' : ''}`}>{labelOf(p.status_id, p.gender) || '—'}</span>}</td>
                <td className={base}>{editing ? txt(row, 'phone', { dir: 'ltr', inputMode: 'tel', 'aria-label': 'الموبايل' }) : <span className={`${text} block`} dir="ltr">{phoneLink(n1)}</span>}</td>
                <td className={`${cell} bg-gold/10`}>{statusCell(p, SLOTS[0], n1)}</td>
                <td className={base}>{editing ? txt(row, 'phone2', { dir: 'ltr', inputMode: 'tel', 'aria-label': 'موبايل آخر' }) : <span className={`${text} block`} dir="ltr">{phoneLink(n2)}</span>}</td>
                <td className={`${cell} bg-gold/10`}>{statusCell(p, SLOTS[1], n2)}</td>
                {editing ? (
                  <>
                    <td className={base}>{relationCell(row)}</td>
                    <td className={base}><select value={gender} onChange={(e) => set(row, 'gender', e.target.value)} className={input}><option value="">—</option><option value="male">ذكر</option><option value="female">أنثى</option></select></td>
                    <td className={base}>{sel(row, 'marital_status_id', maritals)}</td>
                    <td className={base}>{txt(row, 'job')}</td>
                    <td className={base}><input type="date" value={get(row, 'birth_date')} onChange={(e) => set(row, 'birth_date', e.target.value)} className={input} /></td>
                    <td className={base}>{confessorCell(row)}</td>
                    <td className={base}>{txt(row, 'notes', { 'aria-label': 'ملاحظات' })}</td>
                  </>
                ) : (
                  <>
                    <td className={`${base} ${text}`}>{labelOf(p.relation_id, p.gender) || p.extra?.relation_other || '—'}</td>
                    <td className={`${base} ${text}`}>{GENDERS[p.gender] || '—'}</td>
                    <td className={`${base} ${text}`}>{labelOf(p.marital_status_id, p.gender) || '—'}</td>
                    <td className={`${base} ${text}`}>{p.job || '—'}</td>
                    <td className={`${base} ${text}`}>{p.birth_date || '—'}</td>
                    <td className={`${base} ${text}`}>{confessorNames(p, lookups).join('، ') || NONE}</td>
                    <td className={`${base} ${text} min-w-[9rem] whitespace-normal`}>{personFormDefault(p, 'notes') || '—'}</td>
                  </>
                )}
                <td className={`${base} text-center`}>
                  {row.isNew
                    ? <button type="button" onClick={() => onRemoveNew(row.id)} aria-label="حذف الصف" className="p-2 text-red-700"><X className="h-4 w-4" /></button>
                    : <button type="button" onClick={() => onDetails(p)} aria-label={`كل بيانات ${p.full_name}`} title="كل البيانات" className="p-2 text-gray-500 hover:text-maroon"><MoreHorizontal className="h-4 w-4" /></button>}
                </td>
              </tr>
            );
          })}
          {rows.length === 0 && <tr><td colSpan={14} className="p-6 text-center text-gray-500">لا يوجد أفراد مسجلون لهذه الأسرة</td></tr>}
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
