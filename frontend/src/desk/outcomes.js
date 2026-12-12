// How a call can end. The same four keys are stored in call_logs.outcome and counted in the daily report.
export const OUTCOMES = [
  { key: 'updated', label: 'تم التحديث', short: 'أسر تم تحديثها', tone: 'green' },
  { key: 'callback', label: 'موعد لاحق', short: 'اتصالات لموعد لاحق', tone: 'rose' },
  { key: 'busy', label: 'مشغول', short: 'محاولات مشغول', tone: 'amber' },
  { key: 'no_answer', label: 'لا يوجد رد', short: 'محاولات بلا رد', tone: 'slate' },
];

// «افتقاد الأسر»: telling a family the priest is coming today (kept out of OUTCOMES: it is not a "update" call)
export const INFORMED = { key: 'informed', label: 'تم إبلاغ الأسرة', short: 'أسر تم إبلاغها', tone: 'green' };

export const outcomeOf = (key) => (key === INFORMED.key ? INFORMED : OUTCOMES.find((o) => o.key === key));

// tailwind classes per tone (full class names, so Tailwind can see them)
export const TONE = {
  green: { card: 'bg-green-50 border-green-200 text-green-800', chip: 'bg-green-100 text-green-800', on: 'bg-green-600 text-white border-green-600' },
  rose: { card: 'bg-rose-50 border-rose-200 text-rose-800', chip: 'bg-rose-100 text-rose-800', on: 'bg-rose-600 text-white border-rose-600' },
  amber: { card: 'bg-amber-50 border-amber-200 text-amber-800', chip: 'bg-amber-100 text-amber-800', on: 'bg-amber-500 text-white border-amber-500' },
  slate: { card: 'bg-slate-100 border-slate-200 text-slate-700', chip: 'bg-slate-200 text-slate-700', on: 'bg-slate-600 text-white border-slate-600' },
};
