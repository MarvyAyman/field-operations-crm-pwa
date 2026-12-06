import InstallBanner from '../components/InstallBanner.jsx';
import { Navigate } from 'react-router-dom';
import { useState } from 'react';
import { WifiOff, RefreshCw } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { rememberedBrand, logoFallback } from '../branding.js';
import { useOnline } from '../online.js';
import { supabase } from '../supabase';

// Google can send the user back with an error (for example they pressed "Cancel")
function errorFromUrl() {
  const q = new URLSearchParams(window.location.search);
  const h = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  return q.get('error_description') || h.get('error_description') || '';
}

export default function Login() {
  const { user, signingIn, loginError } = useAuth();
  const brand = rememberedBrand();
  const online = useOnline();
  const [error, setError] = useState(() => (errorFromUrl() ? 'لم يكتمل تسجيل الدخول. حاول مرة أخرى.' : ''));
  const [starting, setStarting] = useState(false);

  // already signed in (the session is saved on the device) -> go straight in
  if (user) return <Navigate to="/" replace />;

  const handleGoogle = async () => {
    setError('');
    setStarting(true);
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/login`,
        queryParams: { prompt: 'select_account' }, // let the servant pick the right Google account
      },
    });
    if (err) {
      console.error(err);
      setError('تعذّر بدء تسجيل الدخول. حاول مرة أخرى.');
      setStarting(false);
    } // otherwise the browser is now moving to Google
  };

  const busy = starting || signingIn;
  const message = loginError || error;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-cream">
      <img
        src={brand.logo}
        onError={logoFallback}
        alt={brand.name}
        width={96}
        height={96}
        className="mb-6 object-contain"
      />
      <h1 className="text-3xl font-bold text-navy mb-2">{brand.name}</h1>
      <p className="text-gray-600 mb-8">خدمة الأسر</p>

      <div id="logged-out-ui" className="w-full max-w-sm flex justify-center">
        {!online ? (
          <div className="text-center text-navy bg-white rounded-xl p-4 shadow-sm">
            <WifiOff className="w-6 h-6 mx-auto mb-2 text-maroon" />
            <p className="font-bold">تسجيل الدخول لأول مرة يحتاج إنترنت</p>
            <p className="text-sm text-gray-600 mt-1">
              بعد الدخول مرة واحدة يمكنك استخدام التطبيق بدون اتصال.
            </p>
          </div>
        ) : signingIn ? (
          <p className="text-navy font-bold flex items-center gap-2">
            <RefreshCw className="w-5 h-5 animate-spin" /> جاري تسجيل الدخول...
          </p>
        ) : (
          <button
            type="button"
            onClick={handleGoogle}
            disabled={busy}
            className="w-full bg-white text-navy font-bold text-lg py-3 px-6 rounded-full border border-gray-300 shadow-sm disabled:opacity-60"
          >
            الدخول بحساب Google
          </button>
        )}
      </div>

      <InstallBanner className="mt-6 w-full max-w-sm" />

      {message && <p className="text-red-600 mt-4 text-center font-bold">{message}</p>}
    </div>
  );
}
