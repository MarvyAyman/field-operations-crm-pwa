import { lastVisitByFamily } from '../data.js';

const latest = (...dates) => dates.filter(Boolean).map((d) => ({ d, t: new Date(d).getTime() })).filter((x) => !Number.isNaN(x.t)).sort((a, b) => b.t - a.t)[0]?.d || null;

// «آخر تحديث» of every family = the latest of a call that updated the data («تم التحديث») and a registered visit
// (the visit dates the server sends, the visits on this device, and the family's old last_visit_on).
// -> Map(familyId -> { last, by: 'call' | 'visit' }) ; a family that was never updated is not in the map.
export function familyUpdates(families, updateRows, visits) {
  const localVisit = lastVisitByFamily(visits.filter((v) => !v.deleted_at));
  const server = new Map(updateRows.map((r) => [r.family_id, r]));
  const out = new Map();
  for (const f of families) {
    const s = server.get(f.id);
    const visit = latest(s?.last_visit, localVisit.get(f.id), f.last_visit_on);
    const best = latest(s?.last_updated, visit);
    if (best) out.set(f.id, { last: best, by: best === visit && best !== s?.last_updated ? 'visit' : 'call' });
  }
  return out;
}
