import { getDB, createRow, updateRow } from '../db';
import { newId } from '../data.js';
import { PERSON_KINDS, hhmm } from './appointments.js';

// "Register by itself when the time comes" — done on the device, no server job (so it costs nothing on the free plan and
// works offline): whenever the app is open (and when it comes back to the screen) the planned communion / confession
// appointments whose time has passed are recorded with the appointment's own date, then marked done. The sync sends them later.
const KEY = 'auto_record';
export const isAutoOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const setAutoOn = (on) => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* private mode */ } };

const dueAt = (a) => new Date(`${a.starts_on}T${hhmm(a.starts_time) || '23:59'}:00`);

let running = false;
// returns { communion: n, confession: n, meeting: n } of what was recorded / completed
export async function runAutoRecord(churchId, now = new Date()) {
  const out = { communion: 0, confession: 0, meeting: 0 };
  if (running || !isAutoOn()) return out;
  running = true;
  try {
    const db = await getDB();
    const all = (await db.getAll('appointments')).filter((a) => !a.deleted_at && a.status === 'planned' && a.starts_on && dueAt(a) <= now);
    // a meeting has nothing to record: when its time comes it is simply marked done. A visit is never touched here.
    for (const a of all.filter((x) => x.kind === 'meeting')) {
      await updateRow('appointments', a.id, { status: 'done', done_at: new Date().toISOString() });
      out.meeting += 1;
    }
    const appts = all.filter((a) => PERSON_KINDS.includes(a.kind) && a.person_id);
    if (appts.length === 0) return out;
    const people = new Map((await db.getAll('people')).filter((p) => !p.deleted_at).map((p) => [p.id, p]));
    const events = (await db.getAll('person_events')).filter((e) => !e.deleted_at);
    for (const a of appts) {
      const person = people.get(a.person_id);
      if (!person) continue;
      const same = events.some((e) => e.person_id === a.person_id && e.kind === a.kind && e.event_on === a.starts_on);
      if (!same) {
        const stamp = new Date().toISOString();
        await createRow('person_events', {
          id: newId(), church_id: churchId ?? null, person_id: a.person_id, kind: a.kind, event_on: a.starts_on,
          confessor_id: a.kind === 'confession' ? person.confessor_id || null : null, notes: a.note || null, created_at: stamp, updated_at: stamp,
        });
        out[a.kind] += 1;
      }
      await updateRow('appointments', a.id, { status: 'done', done_at: new Date().toISOString() });
    }
  } finally { running = false; }
  return out;
}
