import { Download, Share, X } from 'lucide-react';
import { useInstall } from '../install.js';

// "Install the app" card. Shown only while the app is not installed; closing it hides it for a week.
export default function InstallBanner({ className = '' }) {
  const { mode, install, close } = useInstall();
  if (!mode) return null;
  return (
    <section
      aria-label="تثبيت التطبيق"
      className={`relative rounded-2xl border border-gold bg-maroon p-4 pl-11 text-white shadow-md ${className}`}
    >
      <button type="button" onClick={close} aria-label="إغلاق" className="absolute left-2 top-2 rounded-full p-1.5 text-white/70">
        <X className="h-5 w-5" />
      </button>
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10">
          <Download className="h-6 w-6 text-gold" />
        </span>
        <div className="min-w-0 flex-1 text-right">
          <p className="font-bold">تثبيت التطبيق على الهاتف</p>
          {mode === 'prompt' ? (
            <p className="text-sm text-white/80">وصول مباشر من الشاشة الرئيسية وتسجيل الزيارات حتى بدون إنترنت.</p>
          ) : (
            <p className="text-sm text-white/80">
              اضغط زر المشاركة <Share className="mx-0.5 inline h-4 w-4 align-text-bottom text-gold" /> ثم اختر «إضافة إلى الشاشة الرئيسية».
            </p>
          )}
        </div>
      </div>
      {mode === 'prompt' && (
        <button type="button" onClick={install} className="mt-3 w-full rounded-xl bg-gold p-3 font-bold text-navy">
          تثبيت التطبيق
        </button>
      )}
    </section>
  );
}
