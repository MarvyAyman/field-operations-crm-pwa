import { createRow, updateRow } from '../db';
import { newId } from '../data.js';
import { todayIso } from '../confession/confessors.js';

// The "يحتاج مناولة بالبيت" tick of the person form  <->  the person's row in communion_members.
//   members = all communion_members rows (any status).  Returns true when something was written.
export const activeMemberOf = (members, personId) =>
  members.find((m) => m.person_id === personId && !m.deleted_at && m.status === 'active') || null;

// recordOn = 'YYYY-MM-DD' -> also record a communion given on that day (skipped when the same day is already recorded)
export async function applyCommunionTick({ personId, wanted, members, churchId, recordOn = null, events = [] }) {
  let wrote = false;
  if (wanted && recordOn) {
    const same = events.some((e) => e.person_id === personId && e.kind === 'communion' && !e.deleted_at && e.event_on === recordOn);
    if (!same) {
      const now = new Date().toISOString();
      await createRow('person_events', { id: newId(), church_id: churchId ?? null, person_id: personId, kind: 'communion', event_on: recordOn, confessor_id: null, notes: null, created_at: now, updated_at: now });
      wrote = true;
    }
  }
  return (await setMembership({ personId, wanted, members, churchId })) || wrote;
}

async function setMembership({ personId, wanted, members, churchId }) {
  const own = members.filter((m) => m.person_id === personId && !m.deleted_at);
  const active = own.find((m) => m.status === 'active');
  if (wanted) {
    if (active) return false;
    const archived = own[0];
    if (archived) {
      await updateRow('communion_members', archived.id, { status: 'active', archive_reason: null, archived_on: null });
      return true;
    }
    const now = new Date().toISOString();
    await createRow('communion_members', { id: newId(), church_id: churchId ?? null, person_id: personId, note: null, status: 'active', created_at: now, updated_at: now });
    return true;
  }
  if (!active) return false;
  // not needed any more: moved to the archived list (can be restored there), the history of communions stays
  await updateRow('communion_members', active.id, { status: 'archived', archive_reason: 'recovered', archived_on: todayIso() });
  return true;
}
