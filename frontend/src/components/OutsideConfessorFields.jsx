import ConfessorFields from './ConfessorFields.jsx';
import { Field } from './ui.jsx';
import { inputClass, lookupsFor, LOOKUP } from '../data.js';

// A confessor who is not in a church family: only what the confession list needs —
// name, address (free text), confession priest(s), church membership number and phones.
export default function OutsideConfessorFields({ get, set, lookups }) {
  const confessors = lookupsFor(lookups, LOOKUP.confessor);
  return (
    <>
      <Field label="الاسم *">
        <input type="text" value={get('full_name')} onChange={set('full_name')} className={inputClass} />
      </Field>
      <Field label="العنوان">
        <textarea rows={2} value={get('address')} onChange={set('address')} className={inputClass} placeholder="مثال: شارع ... – مدينة ..." />
      </Field>
      <ConfessorFields get={get} set={set} confessors={confessors} gender="" />
      <Field label="رقم العضوية الكنسية">
        <input type="text" dir="ltr" value={get('membership_no')} onChange={set('membership_no')} className={inputClass} />
      </Field>
      <Field label="رقم الموبايل">
        <input type="tel" inputMode="tel" dir="ltr" value={get('phone')} onChange={set('phone')} className={inputClass} placeholder="01xxxxxxxxx" />
      </Field>
      <Field label="موبايل آخر">
        <input type="tel" inputMode="tel" dir="ltr" value={get('phone2')} onChange={set('phone2')} className={inputClass} />
      </Field>
    </>
  );
}
