// One shared lock for "the page behind an overlay must not scroll". Several overlays can be open at the same moment
// (a sheet closing while the search opens), so it is counted: the page is released only when the LAST overlay lets go.
// (Each overlay used to save and restore the body style on its own, and the one that closed last put back a stale
// "overflow: hidden" — the page then could not be scrolled until the app was closed.)
let count = 0;
let saved = null;
let scrollY = 0;

export function lockScroll() {
  if (count === 0) {
    const { overflow, position, top, width } = document.body.style;
    saved = { overflow, position, top, width };
    scrollY = window.scrollY;
    document.body.style.overflow = 'hidden';
    document.body.style.position = 'fixed';   // iOS ignores overflow:hidden alone
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = '100%';
  }
  count += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    count -= 1;
    if (count === 0) {
      Object.assign(document.body.style, saved);
      window.scrollTo(0, scrollY);
    }
  };
}
