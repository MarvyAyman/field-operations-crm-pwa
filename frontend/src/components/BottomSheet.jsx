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
    // lock the page behind the sheet (iOS ignores overflow:hidden alone): the body is pinned in place, then restored
    const { overflow, position, top, width } = document.body.style;
    const y = window.scrollY;
    document.body.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.top = `-${y}px`;
    document.body.style.width = '100%';
    return () => {
      cancelAnimationFrame(id);
      Object.assign(document.body.style, { overflow, position, top, width });
      window.scrollTo(0, y);
    };
  }, []);

  // a touch-move that cannot scroll anything inside the sheet (short or empty content, the dark area) must not move the page
  useEffect(() => {
    const el = rootRef.current;
    const block = (e) => {
      const b = bodyRef.current;
      if (b && b.contains(e.target) && b.scrollHeight > b.clientHeight) return;
      e.preventDefault();
    };
    el?.addEventListener('touchmove', block, { passive: false });
    return () => el?.removeEventListener('touchmove', block);
  }, []);

  const close = useCallback(() => {
    setShown(false);
    setTimeout(onClose, 220);
  }, [onClose]);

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
