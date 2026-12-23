import { OUTCOMES, TONE } from '../outcomes.js';

// The four counters of the daily report (+ the number of families reached)
export default function SummaryCards({ counts }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 lg:gap-4">
      {OUTCOMES.map((o) => (
        <div key={o.key} className={`rounded-2xl border p-4 lg:p-5 ${TONE[o.tone].card}`}>
          <p className="text-3xl lg:text-4xl font-extrabold">{counts[o.key] ?? 0}</p>
          <p className="mt-1 font-bold">{o.short}</p>
        </div>
      ))}
    </div>
  );
}
