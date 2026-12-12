import { lockScroll } from '../scrollLock.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// A sheet that slides up from the bottom (like Instagram comments). Closes by: tapping the dark area, Esc,
// pulling the handle / title down, or the close() the content gets. `children` may be a function(close).
export default function BottomSheet({ title, label, onClose, children }) {
  const [shown, setShown] = useState(false); // false -> sheet is below the screen (start / end of the animation)
  const [drag, setDrag] = useState(0);
  const start = useRef(null);
  const rootRef = useRef(null);
  const bodyRef = useRef(null);
  const dragRef = useRef(0); // latest pull distance, readable in the touch handlers without waiting for a re-render

  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    const unlock = lockScroll();   // the page behind the sheet does not move
    return () => { cancelAnimationFrame(id); unlock(); };
  }, []);

  // Touch inside the sheet (like Instagram comments):
  //  - the list scrolls normally;
  //  - when it is already at the top and the finger keeps pulling down, the whole sheet follows the finger,
  //    and letting go far enough closes it (a short pull springs back);
  //  - a touch that can scroll nothing never moves the page behind.
  const pull = useRef({ y0: 0, active: false });
  const closeRef = useRef(null);
  useEffect(() => {
    const el = rootRef.current;
    const onStart = (e) => { pull.current = { y0: e.touches[0].clientY, active: false }; };
    const onMove = (e) => {
      const b = bodyRef.current;
      const inBody = b && b.contains(e.target);
      if (!inBody || b.scrollHeight <= b.clientHeight) {
        // handle/title are driven by the React handlers below; elsewhere nothing may scroll the page
        if (e.cancelable) e.preventDefault();
        if (inBody) {                       // short content: pulling it down also pulls the sheet
          const dy = e.touches[0].clientY - pull.current.y0;
          if (dy > 0 || pull.current.active) { pull.current.active = true; dragRef.current = Math.max(0, dy); setDrag(dragRef.current); }
        }
        return;
      }
      const y = e.touches[0].clientY;
      if (b.scrollTop > 0 && !pull.current.active) { pull.current.y0 = y; return; }   // still scrolling the list
      const dy = y - pull.current.y0;
      if (dy > 0 || pull.current.active) {
        if (e.cancelable) e.preventDefault();
        pull.current.active = true;
        dragRef.current = Math.max(0, dy);
        setDrag(dragRef.current);
      }
    };
    const onEnd = () => {
      if (!pull.current.active) return;
      pull.current.active = false;
      const far = dragRef.current > 90;
      dragRef.current = 0;
      if (far) closeRef.current?.();
      setDrag(0);
    };
    el?.addEventListener('touchstart', onStart, { passive: true });
    el?.addEventListener('touchmove', onMove, { passive: false });
    el?.addEventListener('touchend', onEnd);
    el?.addEventListener('touchcancel', onEnd);
    return () => {
      el?.removeEventListener('touchstart', onStart);
      el?.removeEventListener('touchmove', onMove);
      el?.removeEventListener('touchend', onEnd);
      el?.removeEventListener('touchcancel', onEnd);
    };
  }, []);

  const close = useCallback(() => {
    setShown(false);
    setTimeout(onClose, 220);
  }, [onClose]);
  useEffect(() => { closeRef.current = close; }, [close]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  const onTouchStart = (e) => { start.current = e.touches[0].clientY; };
  const onTouchMove = (e) => {
    if (start.current == null) return;
    dragRef.current = Math.max(0, e.touches[0].clientY - start.current);
    setDrag(dragRef.current);
  };
  const onTouchEnd = () => {
    const far = dragRef.current > 90;
    start.current = null;
    dragRef.current = 0;
    if (far) close();
    setDrag(0);
  };

  // drawn straight into <body> so no page container can put the bottom bar or the list above (or in front of) the sheet
  return createPortal(
    <div ref={rootRef} className="fixed inset-0 z-[100]" role="presentation">
      <div
        className="absolute inset-0 touch-none bg-black transition-opacity duration-200"
        style={{ opacity: shown ? Math.max(0, 0.4 - drag / 800) : 0 }}
        onClick={close}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : label}
        className="absolute inset-x-0 bottom-0 mx-auto w-full max-w-md rounded-t-3xl bg-white shadow-2xl"
        style={{
          transform: `translateY(${shown ? drag : 1000}px)`,
          transition: drag ? 'none' : 'transform 220ms cubic-bezier(0.32, 0.72, 0, 1)',
          paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
        }}
      >
        <div onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} className="touch-none select-none pt-2">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-gray-300" />
          <div className="px-4 py-3 text-center font-bold text-navy">{title}</div>
        </div>
        <div ref={bodyRef} className="max-h-[70vh] overflow-y-auto overscroll-contain px-3 pb-2">{typeof children === 'function' ? children(close) : children}</div>
      </div>
    </div>,
    document.body,
  );
}
