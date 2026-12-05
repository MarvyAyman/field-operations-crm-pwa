import { NavLink, Outlet } from 'react-router-dom';
import { Church, Home, Users, ClipboardList, LogOut, Monitor } from 'lucide-react';
import { useAuth } from '../../auth.jsx';

const LINKS = [
  { to: '/desk', label: 'ملخص اليوم', icon: Home, end: true },
  { to: '/desk/families', label: 'الأسر', icon: Users },
  { to: '/desk/log', label: 'سجل التحديثات', icon: ClipboardList },
];

// Desktop shell: navy sidebar on the right (the page is RTL), the page on the left.
export default function DeskLayout() {
  const { user, logout } = useAuth();
  return (
    <>
      {/* the call-center pages are made for a computer screen */}
      <div className="lg:hidden min-h-screen flex flex-col items-center justify-center gap-3 p-8 text-center text-navy">
        <Monitor className="w-12 h-12" />
        <p className="text-xl font-bold">هذه الصفحات مخصصة لشاشة الكمبيوتر</p>
        <p className="text-gray-600">افتحي التطبيق من جهاز بشاشة أكبر.</p>
        <button type="button" onClick={logout} className="mt-2 text-maroon font-bold">تسجيل الخروج</button>
      </div>

      <div className="hidden lg:flex min-h-screen">
        <aside className="w-64 shrink-0 bg-navy text-white flex flex-col sticky top-0 h-screen">
          <div className="p-6 text-center border-b border-white/10">
            <Church className="w-12 h-12 mx-auto text-gold" />
            <p className="mt-2 font-bold text-lg">فريق الزيارات الأسرية</p>
            <p className="text-sm text-white/60">كنيستنا .. أسرة واحدة</p>
          </div>
          <nav className="flex-1 py-4">
            {LINKS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) => `flex items-center gap-3 px-6 py-3.5 font-bold border-r-4 ${isActive ? 'bg-white/10 border-gold' : 'border-transparent text-white/80 hover:bg-white/5'}`}
              >
                <Icon className="w-5 h-5" /> {label}
              </NavLink>
            ))}
          </nav>
          <div className="p-4 border-t border-white/10 text-sm">
            <p className="font-bold truncate">{user?.name}</p>
            <p className="text-white/60 mb-3">موظف الاتصال</p>
            <button type="button" onClick={logout} className="flex items-center gap-2 text-white/80 hover:text-white">
              <LogOut className="w-4 h-4" /> تسجيل الخروج
            </button>
          </div>
        </aside>
        <main className="flex-1 min-w-0 p-8 max-w-6xl">
          <Outlet />
        </main>
      </div>
    </>
  );
}
