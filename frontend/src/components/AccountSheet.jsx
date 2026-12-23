import { Link } from 'react-router-dom';
import { ChevronLeft, LogOut, Settings } from 'lucide-react';
import BottomSheet from './BottomSheet.jsx';
import PriestAvatar from './PriestAvatar.jsx';
import { useAuth } from '../auth.jsx';

// The account menu stays short — who is signed in, a way to the settings page, sign out. The options themselves live on /settings.
export default function AccountSheet({ onClose, onLogout }) {
  const { user } = useAuth();

  return (
    <BottomSheet title="حسابي" onClose={onClose}>
      {(close) => (
        <div className="space-y-4 pb-2 text-right">
          <div className="flex items-center gap-3">
            <PriestAvatar size={64} />
            <div className="min-w-0">
              <p className="truncate text-lg font-bold text-navy">{user?.name || 'الحساب'}</p>
              <p className="truncate text-sm text-gray-500" dir="ltr" style={{ textAlign: 'right' }}>{user?.email}</p>
            </div>
          </div>

          <Link to="/settings" onClick={close} className="flex items-center gap-3 rounded-2xl bg-gray-50 p-4 font-bold text-navy">
            <Settings className="h-6 w-6 text-maroon" />
            <span className="flex-1">الإعدادات</span>
            <ChevronLeft className="h-5 w-5 text-gray-400" />
          </Link>

          <button type="button" onClick={() => { close(); setTimeout(onLogout, 260); }} className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-50 p-4 font-bold text-red-600">
            <LogOut className="w-5 h-5" /> تسجيل الخروج
          </button>
        </div>
      )}
    </BottomSheet>
  );
}
