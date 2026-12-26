// How a call can end. The same four keys are stored in call_logs.outcome and counted in the daily report.
export const OUTCOMES = [
  { key: 'updated', label: 'تم التحديث', short: 'أسر تم تحديثها', tone: 'green' },
  { key: 'callback', label: 'موعد لاحق', short: 'اتصالات لموعد لاحق', tone: 'rose' },
  { key: 'busy', label: 'مشغول', short: 'محاولات مشغول', tone: 'amber' },
  { key: 'no_answer', label: 'لا يوجد رد', short: 'محاولات بلا رد', tone: 'slate' },
  { key: 'refused', label: 'تم الرد ورفض الإدلاء بالبيانات', short: 'ردوا ورفضوا البيانات', tone: 'red' },
];

// «افتقاد الأسر»: telling a family the priest is coming today (kept out of OUTCOMES: it is not a "update" call)
export const INFORMED = { key: 'informed', label: 'تم إبلاغ الأسرة', short: 'أسر تم إبلاغها', tone: 'green' };

export const outcomeOf = (key) => (key === INFORMED.key ? INFORMED : OUTCOMES.find((o) => o.key === key));

// Per-person call status, set from the family page's table (kept in people.extra.call_status, so it syncs like any person data)
export const CALL_STATUSES = [
  { key: 'replied', label: 'رد', tone: 'green' },
  { key: 'suspended', label: 'مرفوع مؤقتاً من الخدمة', tone: 'slate' },
  { key: 'closed', label: 'مغلق أو غير متاح', tone: 'slate' },
  { key: 'no_reply', label: 'لم يرد', tone: 'amber' },
  { key: 'later', label: 'رد بموعد لاحق', tone: 'sky' },
  { key: 'bad_network', label: 'الشبكة وحشة', tone: 'amber' },
  { key: 'wrong_number', label: 'الرقم غلط', tone: 'red' },
];
export const callStatusOf = (key) => CALL_STATUSES.find((c) => c.key === key);

// tailwind classes per tone (full class names, so Tailwind can see them)
export const TONE = {
  green: { card: 'bg-green-50 border-green-200 text-green-800', chip: 'bg-green-100 text-green-800', on: 'bg-green-600 text-white border-green-600' },
  rose: { card: 'bg-rose-50 border-rose-200 text-rose-800', chip: 'bg-rose-100 text-rose-800', on: 'bg-rose-600 text-white border-rose-600' },
  amber: { card: 'bg-amber-50 border-amber-200 text-amber-800', chip: 'bg-amber-100 text-amber-800', on: 'bg-amber-500 text-white border-amber-500' },
  sky: { card: 'bg-sky-50 border-sky-200 text-sky-800', chip: 'bg-sky-100 text-sky-800', on: 'bg-sky-600 text-white border-sky-600' },
  red: { card: 'bg-red-50 border-red-200 text-red-800', chip: 'bg-red-100 text-red-800', on: 'bg-red-600 text-white border-red-600' },
  slate: { card: 'bg-slate-100 border-slate-200 text-slate-700', chip: 'bg-slate-200 text-slate-700', on: 'bg-slate-600 text-white border-slate-600' },
};

// The call's overall result, worked out from the statuses of the numbers dialled TODAY (older statuses belong to earlier calls).
// It only pre-selects a button: the caller can change it. Someone replied -> «تم التحديث» (she picks «رفض الإدلاء بالبيانات» herself if they refused).
export function suggestOutcome(people, today) {
  const keys = [];
  for (const p of people) {
    const x = p.extra || {};
    for (const [k, at] of [['call_status', 'call_status_at'], ['call_status2', 'call_status2_at']]) {
      if (x[k] && x[at] && new Date(x[at]).toLocaleDateString('en-CA') === today) keys.push(x[k]);
    }
  }
  if (keys.includes('replied')) return 'updated';
  if (keys.includes('later')) return 'callback';
  return keys.length ? 'no_answer' : '';
}
