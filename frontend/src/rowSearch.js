import { searchKey } from './data.js';

// the scopes shown as chips under the in-page search bars (confession / communion lists)
export const SCOPES = [
  { key: 'all', label: 'الكل' },
  { key: 'name', label: 'الأفراد' },
  { key: 'phone', label: 'التليفونات' },
  { key: 'street', label: 'الشوارع' },
  { key: 'building', label: 'المباني' },
  { key: 'area', label: 'المناطق' },
];

// "المنطقة 3 › شارع الجيش › مبنى 12 › الدور 2 › شقة 5" -> the parts of the address
const part = (where, i) => String(where || '').split('›')[i] || '';

const words = (q) => searchKey(q).split(' ').filter(Boolean);
const digits = (s) => searchKey(s).replace(/[^0-9]/g, '');

// does the row match the typed text, looking only where the chip says
export function rowMatches(row, q, scope = 'all') {
  const ws = words(q);
  if (!ws.length) return true;
  const a = row.address;
  // the confession rows keep the address in parts; the communion rows keep it as one text («المنطقة › الشارع › المبنى …»)
  const where = row.where || (a ? [a.area, a.street, a.house && `مبنى ${a.house}`].filter(Boolean).join(' › ') : '');
  const fields = {
    name: [row.name],
    phone: [row.phone],
    street: [a ? a.street : part(where, 1)],
    building: [a ? a.house && `مبنى ${a.house}` : part(where, 2)],
    area: [a ? a.area : part(where, 0)],
    all: [row.name, row.phone, where],
  }[scope] || [row.name];
  const text = searchKey(fields.filter(Boolean).join(' '));
  const num = fields.map(digits).join(' ');
  return ws.every((w) => text.includes(w) || (/^\d+$/.test(w) && num.includes(w)));
}

// the priest whose name is the signed-in person's name (so a priest's account opens on his own children)
export function priestOfUser(priests, userName, labelOf) {
  const core = (s) => words(String(s || '').replace(/(^|\s)(ال)?(ابونا|أبونا|الأب|ابو|أبو)(?=\s|$)/g, ' ')).filter((w) => w.length > 1);
  const mine = core(userName);
  if (!mine.length) return '';
  const hit = priests.find((p) => {
    const c = core(labelOf(p));
    return c.length > 0 && c.every((w) => mine.includes(w));
  });
  return hit ? hit.id : '';
}
