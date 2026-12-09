// What a delete of streets / buildings would remove: counts shown in the confirmation (live rows only)
export function treeCounts(data, { streetIds = [], buildingIds = [] }) {
  const live = (r) => !r.deleted_at;
  const streets = new Set(streetIds);
  const buildings = new Set(buildingIds);
  for (const b of data.buildings) if (live(b) && streets.has(b.street_id)) buildings.add(b.id);
  const families = new Set(data.families.filter((f) => live(f) && buildings.has(f.building_id)).map((f) => f.id));
  const people = data.people.filter((p) => live(p) && families.has(p.family_id)).length;
  return { buildings: buildings.size, families: families.size, people };
}

// the lines of the red confirmation box
export function treeLines(c, { streets = 0 } = {}) {
  const n = (x) => Number(x).toLocaleString('ar-EG', { useGrouping: false });
  const out = [];
  if (streets) out.push(streets === 1 ? 'شارع واحد' : `${n(streets)} شوارع`);
  if (c.buildings) out.push(c.buildings === 1 ? 'مبنى واحد' : `${n(c.buildings)} مبنى`);
  out.push(`${n(c.families)} أسرة`, `${n(c.people)} فرد`);
  return out;
}
