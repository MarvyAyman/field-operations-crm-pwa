import { useMemo, useSyncExternalStore } from 'react';
import { OPEN_SEARCH_EVENT } from './searchIndex.js';

// "Search mode": a search bar of the communion / confession / agenda pages opens the global search in a mode.
//   { mode: 'communion' | 'confession' | 'visit', intent: 'add' | 'find', purpose: 'sheet' | 'agenda', returnTo, draft }
//   add  = pick a person (a «+» button on each person, also inside a family page) and go back to where it started
//   find = look inside the list only; each result shows when it was last recorded
// It lives in sessionStorage so it survives moving to a family page, and expires by itself after 30 minutes.
const KEY = 'pick_session';
const CHANGE = 'pick-session-change';
const TTL = 30 * 60 * 1000;

const read = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };
const emit = () => window.dispatchEvent(new Event(CHANGE));
const subscribe = (fn) => { window.addEventListener(CHANGE, fn); return () => window.removeEventListener(CHANGE, fn); };

const parse = (raw) => {
  if (!raw) return null;
  try { const s = JSON.parse(raw); return s && Date.now() - s.t < TTL ? s : null; } catch { return null; }
};

export const getPick = () => parse(read());
export function endPick() { try { sessionStorage.removeItem(KEY); } catch { /* private mode */ } emit(); }
export function startPick(session) { try { sessionStorage.setItem(KEY, JSON.stringify({ ...session, t: Date.now() })); } catch { /* private mode */ } emit(); }
// start a mode and open the search panel on the current page
export function openPickSearch(session) { startPick(session); window.dispatchEvent(new Event(OPEN_SEARCH_EVENT)); }
export function usePick() {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  return useMemo(() => parse(raw), [raw]);
}
// the person was chosen: back to where the mode started, carrying the choice (and the unfinished form, if any)
export function finishPick(navigate, personId) {
  const s = getPick();
  endPick();
  if (s) navigate(s.returnTo, { state: { picked: { personId, mode: s.mode }, draft: s.draft || null } });
}

// the search / the family page was cancelled: go back to the «add» sheet that started it, with the person it already had (if any)
export function cancelPick(navigate) {
  const s = getPick();
  endPick();
  if (s && s.purpose === 'sheet') navigate(s.returnTo, { state: { picked: { personId: s.keepPersonId || null, mode: s.mode }, draft: s.draft || null } });
}

// «إلغاء» on the family page: back to the page that started the mode with its search open again
// (the mode stays on; closing the search with ✕ is what ends it and reopens the «add» sheet)
export function backToPickSearch(navigate) {
  const s = getPick();
  if (s?.purpose !== 'sheet') { endPick(); return; }
  navigate(s.returnTo);
  setTimeout(() => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT)), 0);
}

// a family was chosen (visit mode)
export function finishPickFamily(navigate, familyId) {
  const s = getPick();
  endPick();
  if (s) navigate(s.returnTo, { state: { picked: { familyId, mode: s.mode }, draft: s.draft || null } });
}

export const MODE_LABEL = { communion: 'المتناولين', confession: 'سجل الاعتراف', visit: 'الزيارات' };
