import { useState, useEffect, useCallback, useRef, createContext, useContext } from 'react';
import API, {
  getToken,
  getCachedUser,
  saveSession,
  saveUser,
  clearSession,
  setPendingLogout,
  flushPendingLogout,
  setUnauthorizedHandler,
  isNetworkError,
} from './api';
import { clearAll, getMeta, setMeta, getOutboxCounts } from './db';
import { syncNow, pushOutbox } from './sync';
import { supabase } from './supabase';

const AuthContext = createContext(null);
const PULL_EVERY_MS = 5 * 60 * 1000;
const SAVE_DEBOUNCE_MS = 1500;
const VISIBLE_AFTER_MS = 2 * 60 * 1000;
const KEEP_ALIVE_MS = 30 * 60 * 1000;

export function AuthProvider({ children }) {
  // Start from the profile saved on the device: the app opens instantly and
  // works with no internet. The server is checked in the background.
  const [user, setUser] = useState(() => getCachedUser());
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const [syncVersion, setSyncVersion] = useState(0); // bumps after every successful sync
  const [signingIn, setSigningIn] = useState(false);   // finishing the Google sign-in
  const [loginError, setLoginError] = useState('');
  const exchanging = useRef(false);

  // Remove the session (and, unless keepData, the local copy of the data) from this device.
  // keepData is used when the server ends the session while changes were not sent yet:
  // they stay on the phone and are sent after the same person logs in again.
  const logoutLocal = useCallback(async ({ keepData = false } = {}) => {
    clearSession();
    if (!keepData) {
      try { await clearAll(); } catch (e) { console.error(e); }
    }
    setUser(null);
  }, []);

  const logoutKeepingUnsent = useCallback(async () => {
    let unsent = 0;
    try {
      const { pending, failed } = await getOutboxCounts();
      unsent = pending + failed;
    } catch (e) { console.error(e); }
    await logoutLocal({ keepData: unsent > 0 });
  }, [logoutLocal]);

  // Sync, the economical way:
  //  - saves call runSync() many times in a row: they are merged into ONE push, 1.5 s after the last save
  //  - a save only pushes; the pull (download of what others changed) happens when it is "due":
  //    app start, the connection coming back, returning to the app, login, or at most every 5 minutes
  //  - runSync({ pull: true }) forces the pull (start, login, manual)
  const syncRun = useRef({ timer: null, running: null, again: null, lastPull: 0 });
  const doSync = useCallback(async (wantPull) => {
    const st = syncRun.current;
    if (!getToken()) return;
    if (st.running) { st.again = { pull: Boolean(st.again?.pull || wantPull) }; return st.running; }
    setSyncing(true);
    st.running = (async () => {
      let pull = wantPull;
      // calls that arrived while syncing are served by another round (still one at a time)
      for (;;) {
        try {
          await pushOutbox();               // never throws on network problems
          setSyncVersion((v) => v + 1);     // pending badge / lists refresh
          if (pull || Date.now() - st.lastPull > PULL_EVERY_MS) {
            const result = await syncNow();
            if (result) {
              st.lastPull = Date.now();
              setSyncError(false);
              setSyncVersion((v) => v + 1);
            }
          }
        } catch (err) {
          if (err.response?.status !== 401) setSyncError(true); // 401 is handled by logoutLocal
          console.error('sync failed', err);
        }
        if (!st.again) break;
        pull = st.again.pull;
        st.again = null;
      }
      st.running = null;
      setSyncing(false);
    })();
    return st.running;
  }, []);

  const runSync = useCallback((opts) => {
    const st = syncRun.current;
    if (opts?.pull) {                       // asked for explicitly: now
      clearTimeout(st.timer); st.timer = null;
      return doSync(true);
    }
    clearTimeout(st.timer);
    st.timer = setTimeout(() => { st.timer = null; doSync(false); }, SAVE_DEBOUNCE_MS);
    return undefined;
  }, [doSync]);

  // Ask the server if the saved session is still good, then sync.
  // Offline / server down -> do nothing: the user stays signed in.
  const verifySession = useCallback(async () => {
    if (!getToken()) {
      flushPendingLogout();
      return;
    }
    try {
      const res = await API.get('/auth/me/');
      saveUser(res.data);
      setUser(res.data);
      // remember whose data is on this phone (sessions from before this field existed)
      if (!(await getMeta('owner'))) await setMeta('owner', res.data.email);
    } catch (err) {
      if (isNetworkError(err)) return;
      // 401 is already handled by the interceptor; 403 = removed/disabled in the members table
      if (err.response.status === 403) await logoutLocal(); // removed from the service: wipe
      return;
    }
    runSync({ pull: true });
  }, [logoutLocal, runSync]);

  // 401 from any request -> token is dead -> sign out
  useEffect(() => {
    setUnauthorizedHandler(() => logoutKeepingUnsent());
    return () => setUnauthorizedHandler(null);
  }, [logoutKeepingUnsent]);

  // On app start and every time the connection comes back
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    verifySession();
    window.addEventListener('online', verifySession);
    // back to the app after a while (switching apps on the phone): check for what others changed
    let hiddenAt = 0;
    const onVisible = () => {
      if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
      if (hiddenAt && Date.now() - hiddenAt > VISIBLE_AFTER_MS) verifySession();
      hiddenAt = 0;
    };
    document.addEventListener('visibilitychange', onVisible);
    // an app left open for hours keeps its server session alive too (every check renews it)
    const keepAlive = setInterval(() => { if (document.visibilityState === 'visible') verifySession(); }, KEEP_ALIVE_MS);
    return () => { window.removeEventListener('online', verifySession); document.removeEventListener('visibilitychange', onVisible); clearInterval(keepAlive); };
  }, [verifySession]);

  // Swap the Supabase access token for our own app session.
  // The server confirms the token with Supabase and then checks the members table.
  const loginWithSupabase = useCallback(async (accessToken) => {
    // skipAuth: never send an old token while logging in
    const res = await API.post('/auth/supabase/', { access_token: accessToken }, { skipAuth: true });

    // a different person logging in on this phone must never see (or send) the previous person's data
    try {
      const owner = await getMeta('owner');
      if (owner && owner !== res.data.user.email) await clearAll();
      await setMeta('owner', res.data.user.email);
    } catch (e) { console.error(e); }

    saveSession(res.data.token, res.data.user);
    setUser(res.data.user);
    runSync({ pull: true }); // first login downloads all the data in the background
    return res.data.user;
  }, [runSync]);

  // Google -> Supabase sends the browser back to /login?code=...; supabase-js finishes the
  // sign-in and tells us here. We exchange it for the app session and then forget the
  // Supabase session, so only ONE session (ours) exists on the phone.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session || getToken() || exchanging.current) return;
      if (event !== 'SIGNED_IN' && event !== 'INITIAL_SESSION') return;

      exchanging.current = true;
      setSigningIn(true);
      setLoginError('');

      // run outside this callback: supabase-js must not be awaited from inside it
      setTimeout(async () => {
        try {
          await loginWithSupabase(session.access_token);
        } catch (err) {
          if (isNetworkError(err)) {
            setLoginError('تعذّر الوصول إلى الخادم. تأكد من الاتصال بالإنترنت وحاول مرة أخرى.');
          } else {
            setLoginError(err.response?.data?.error || 'فشل تسجيل الدخول. حاول مرة أخرى.');
          }
        } finally {
          await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
          exchanging.current = false;
          setSigningIn(false);
        }
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [loginWithSupabase]);

  // the admin's own on/off switch for the "delete streets / buildings with families" power
  const setDeleteMode = async (on) => {
    const res = await API.post('/auth/delete-mode/', { on });
    saveUser(res.data);
    setUser(res.data);
  };

  const logout = async () => {
    const token = getToken();
    await logoutLocal();
    supabase.auth.signOut({ scope: 'local' }).catch(() => {}); // make sure no old sign-in lingers
    if (!token) return;
    try {
      await API.post('/auth/logout/', null, {
        headers: { Authorization: `Token ${token}` },
        skipAuth: true,
      });
    } catch (err) {
      // offline: revoke the token on the server next time we are online
      if (isNetworkError(err)) setPendingLogout(token);
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, setDeleteMode, logout, syncing, syncError, syncVersion, runSync, signingIn, loginError }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
