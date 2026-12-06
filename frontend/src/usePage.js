import { useState } from 'react';

// Page state that goes back to page 1 whenever `sig` (the filters in use) changes
export function usePage(sig, size) {
  const [state, setState] = useState({ sig: '', page: 1 });
  const page = state.sig === sig ? state.page : 1;
  const setPage = (p) => { setState({ sig, page: p }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const slice = (list) => list.slice((page - 1) * size, page * size);
  const pages = (total) => Math.max(1, Math.ceil(total / size));
  return { page, setPage, slice, pages };
}
