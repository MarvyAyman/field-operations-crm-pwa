import { useCallback, useState } from 'react';

// "Select" mode of a list (like Gmail): start / stop, tap a row to tick it, tick all, the ticked ids.
export function useSelection() {
  const [on, setOn] = useState(false);
  const [ids, setIds] = useState(() => new Set());

  const stop = useCallback(() => { setOn(false); setIds(new Set()); }, []);
  const start = useCallback(() => setOn(true), []);
  const toggle = useCallback((id) => setIds((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  }), []);
  const setAll = useCallback((all) => setIds(new Set(all)), []);
  return { on, ids, start, stop, toggle, setAll };
}

export const arNum = (n) => Number(n).toLocaleString('ar-EG');
