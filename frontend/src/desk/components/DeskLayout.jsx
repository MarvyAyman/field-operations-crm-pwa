import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Church, Home, Users, ClipboardList, LogOut, PanelRightClose, PanelRightOpen, PhoneCall } from 'lucide-react';
import { useAuth } from '../../auth.jsx';

const LINKS = [
  { to: '/desk', label: 'ملخص اليوم', icon: Home, end: true },
  { to: '/desk/families', label: 'تحديث الأسر', icon: Users },
  { to: '/desk/visits', label: 'افتقاد الأسر', icon: PhoneCall },
  { to: '/desk/log', label: 'سجل التحديثات', icon: ClipboardList },
];

// Shell: navy sidebar on the right on a computer (the page is RTL); on a phone a top bar + a bottom menu.
const COLLAPSE_KEY = 'desk_sidebar_collapsed';
const readCollapsed = () => { try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; } };

export default function DeskLayout() {
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(readCollapsed);   // the side bar can fold into a thin icon strip
  const toggle = () => setCollapsed((c) => { try { localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1'); } catch { /* ignore */ } return !c; });
  return (
    <>
      <div className="flex min-h-screen pb-20 lg:pb-0">
        <aside className={`hidden lg:flex ${collapsed ? 'w-[72px]' : 'w-64'} shrink-0 bg-navy text-white flex-col sticky top-0 h-screen transition-[width] duration-200`}>
          <button type="button" onClick={toggle} aria-label={collapsed ? 'إظهار القائمة الجانبية' : 'إخفاء القائمة الجانبية'} aria-expanded={!collapsed} className="m-3 flex h-10 items-center justify-center gap-2 rounded-xl text-white/80 hover:bg-white/10">
            {collapsed ? <PanelRightOpen className="w-6 h-6" /> : <><PanelRightClose className="w-6 h-6" /><span className="text-sm font-bold">إخفاء القائمة</span></>}
          </button>
          <div className={`text-center border-b border-white/10 ${collapsed ? 'pb-3' : 'px-6 pb-6'}`}>
            <Church className={`mx-auto text-gold ${collapsed ? 'w-8 h-8' : 'w-12 h-12'}`} />
            {!collapsed && <><p className="mt-2 font-bold text-lg">فريق الزيارات الأسرية</p><p className="text-sm text-white/60">كنيستنا .. أسرة واحدة</p></>}
          </div>
          <nav className="flex-1 py-4">
            {LINKS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                title={label}
                aria-label={label}
                className={({ isActive }) => `flex items-center gap-3 py-3.5 font-bold border-r-4 ${collapsed ? 'justify-center px-0' : 'px-6'} ${isActive ? 'bg-white/10 border-gold' : 'border-transparent text-white/80 hover:bg-white/5'}`}
              >
                <Icon className="w-5 h-5 shrink-0" /> {!collapsed && label}
              </NavLink>
            ))}
          </nav>
          <div className={`border-t border-white/10 text-sm ${collapsed ? 'p-3 flex justify-center' : 'p-4'}`}>
            {!collapsed && <><p className="font-bold truncate">{user?.name}</p><p className="text-white/60 mb-3">موظف الاتصال</p></>}
            <button type="button" onClick={logout} title="تسجيل الخروج" aria-label="تسجيل الخروج" className="flex items-center gap-2 text-white/80 hover:text-white">
              <LogOut className="w-5 h-5" /> {!collapsed && 'تسجيل الخروج'}
            </button>
          </div>
        </aside>
        <div className="flex-1 min-w-0 flex flex-col">
          {/* phone / tablet: a slim top bar; the menu moves to the bottom */}
          <header className="lg:hidden flex items-center justify-between bg-navy text-white px-4 py-3 border-b-4 border-gold">
            <span className="flex items-center gap-2 font-bold min-w-0"><Church className="w-6 h-6 text-gold shrink-0" /><span className="truncate">فريق الزيارات الأسرية</span></span>
            <button type="button" onClick={logout} aria-label="تسجيل الخروج" className="p-2 -m-2"><LogOut className="w-5 h-5" /></button>
          </header>
          <main className="flex-1 min-w-0 p-4 md:p-6 lg:p-8 max-w-6xl mx-auto w-full">
            <Outlet />
          </main>
        </div>
        <nav aria-label="القائمة" className="lg:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-4 bg-white border-t shadow-[0_-2px_8px_rgba(0,0,0,0.06)]">
          {LINKS.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-[11px] font-bold ${isActive ? 'text-maroon' : 'text-gray-500'}`}>
              <Icon className="w-6 h-6" /> {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </>
  );
}
