import { Save, LogOut } from 'lucide-react';

// the «unsaved data» question of useLeaveGuard
export default function LeaveDialog({ guard, onSave, saveLabel = 'حفظ' }) {
  const { blocker, allow } = guard;
  if (blocker.state !== 'blocked') return null;
  return (
      <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="تأكيد المغادرة">
        <div className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-5 shadow-xl">
          <h2 className="text-lg font-extrabold text-navy">لم يتم الحفظ بعد</h2>
          <p className="text-gray-600">لديك بيانات لم تُحفظ. هل تريد حفظها قبل المغادرة؟</p>
          <button
            type="button" onClick={() => { blocker.reset(); onSave(); }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-maroon p-3.5 font-bold text-white"
          >
            <Save className="h-5 w-5" /> {saveLabel}
          </button>
          <button
            type="button" onClick={() => { allow(); blocker.proceed(); }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-red-200 p-3.5 font-bold text-red-700"
          >
            <LogOut className="h-5 w-5" /> مغادرة بدون حفظ
          </button>
          <button type="button" onClick={() => blocker.reset()} className="w-full p-2.5 font-bold text-navy">
            متابعة التعديل
          </button>
        </div>
      </div>
  );
}
