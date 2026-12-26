// How much of a group of families is updated (by a call or a visit): «٣٢ من ٤٠ أسرة · ٨٠٪» with a bar
export default function UpdateProgress({ done, total, className = '' }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  const ar = (n) => n.toLocaleString('ar-EG');
  return (
    <div className={className}>
      <div className="mb-1 flex items-center justify-between text-sm font-bold">
        <span className={done === total && total ? 'text-green-700' : 'text-navy'}>{done === total && total ? 'كلها محدّثة' : `${ar(done)} من ${ar(total)} محدّثة`}</span>
        <span className="text-gray-600">{ar(pct)}٪</span>
      </div>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="نسبة الأسر المحدّثة" className="h-3 overflow-hidden rounded-full bg-gray-200">
        <div className={`h-full rounded-full transition-all ${pct === 100 ? 'bg-green-600' : 'bg-gold'}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
