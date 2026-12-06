import { useEffect, useState } from 'react';

// "Install the app" support.
//  - Android / Chrome / Edge: the browser fires `beforeinstallprompt` once; we keep it and show our own button.
//  - iPhone / iPad (Safari): there is no install button for web pages, so we only explain the steps.
//  - Already installed (opened from the home screen) or the user closed the banner (for a week): nothing is shown.
// The listener is registered when the app starts (imported by main.jsx) because the event can come before any page is drawn.
const SNOOZE_KEY = 'install-banner-closed-at';
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

let deferred = null;
let installed = false;
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());

const isStandalone = () => {
  try {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  } catch { return false; }
};
const isIos = () => /iphone|ipad|ipod/i.test(window.navigator.userAgent)
  || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
const isIosSafari = () => isIos() && /safari/i.test(window.navigator.userAgent) && !/crios|fxios|edgios|chrome/i.test(window.navigator.userAgent);

const snoozed = () => {
  try {
    const at = Number(localStorage.getItem(SNOOZE_KEY));
    return Boolean(at) && Date.now() - at < SNOOZE_MS;
  } catch { return false; }
};

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; emit(); });
  window.addEventListener('appinstalled', () => { installed = true; deferred = null; emit(); });
  try { window.matchMedia('(display-mode: standalone)').addEventListener('change', emit); } catch { /* old browsers */ }
}

// -> { mode: 'prompt' | 'ios' | null, install(), close() }
export function useInstall() {
  const [, tick] = useState(0);
  useEffect(() => {
    const fn = () => tick((n) => n + 1);
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  }, []);

  let mode = null;
  if (!installed && !isStandalone() && !snoozed()) {
    if (deferred) mode = 'prompt';
    else if (isIosSafari()) mode = 'ios';
  }

  const install = async () => {
    if (!deferred) return;
    const ev = deferred;
    deferred = null;          // the browser lets a prompt be used once
    emit();
    try {
      await ev.prompt();
      const choice = await ev.userChoice;
      if (choice?.outcome === 'accepted') installed = true;
    } catch { /* closed */ }
    emit();
  };
  const close = () => {
    try { localStorage.setItem(SNOOZE_KEY, String(Date.now())); } catch { /* private mode */ }
    emit();
  };
  return { mode, install, close };
}
