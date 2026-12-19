import { useLayoutEffect } from 'react';
import { createBrowserRouter, RouterProvider, Routes, Route, Navigate, useLocation, useNavigationType } from 'react-router-dom';
import { WifiOff } from 'lucide-react';
import { AuthProvider, useAuth } from './auth.jsx';
import { useOnline } from './online.js';
import { trackPath } from './navTrack.js';
import UpdatePrompt from './components/UpdatePrompt.jsx';
import GlobalSearch from './components/GlobalSearch.jsx';
import BottomNav from './components/BottomNav.jsx';
import AutoRecorder from './components/AutoRecorder.jsx';
import Login from './pages/Login';
import Home from './pages/Home';
import Area from './pages/Area';
import Street from './pages/Street';
import Building from './pages/Building';
import BuildingForm from './pages/BuildingForm';
import Family from './pages/Family';
import AddFamily from './pages/AddFamily';
import PersonForm from './pages/PersonForm';
import VisitForm from './pages/VisitForm';
import Dashboard from './pages/Dashboard';
import FollowUp from './pages/FollowUp';
import AppointmentForm from './pages/AppointmentForm';
import MyChildren from './pages/MyChildren';
import ConfessionHistory from './pages/ConfessionHistory';
import Communion from './pages/Communion';
import DeskApp from './desk/DeskApp.jsx';

// حماية الصفحات التي تتطلب تسجيل دخول
// (المستخدم يُقرأ من الجهاز، فيعمل بدون إنترنت)
function ProtectedRoute({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

// شريط يظهر عند انقطاع الإنترنت
function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <div className="bg-gold text-navy text-sm font-bold p-2 flex items-center justify-center gap-2">
      <WifiOff className="w-4 h-4" />
      لا يوجد اتصال — يعمل التطبيق بالبيانات المحفوظة على الجهاز
    </div>
  );
}

const protect = (element) => <ProtectedRoute>{element}</ProtectedRoute>;

// The call-center role has its own desktop pages; everyone else uses the mobile app.
function Shell() {
  const { user } = useAuth();
  if (user?.role === 'caller') return protect(<DeskApp />);
  return (
    <>
      <GlobalSearch />
      {user && <AutoRecorder />}
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={protect(<Home />)} />

        <Route path="/dashboard" element={protect(<Dashboard />)} />
        <Route path="/communion" element={protect(<Communion />)} />
        <Route path="/follow-up" element={protect(<FollowUp />)} />
        <Route path="/agenda/new" element={protect(<AppointmentForm />)} />
        <Route path="/agenda/:appointmentId" element={protect(<AppointmentForm />)} />
        <Route path="/my-children" element={protect(<MyChildren />)} />
          <Route path="/my-children/:personId" element={protect(<ConfessionHistory />)} />

        <Route path="/area/:areaId" element={protect(<Area />)} />
        <Route path="/street/:streetId" element={protect(<Street />)} />

        <Route path="/building/add" element={protect(<BuildingForm />)} />
        <Route path="/building/:buildingId" element={protect(<Building />)} />
        <Route path="/building/:buildingId/edit" element={protect(<BuildingForm />)} />

        <Route path="/family/add" element={protect(<AddFamily />)} />
        <Route path="/family/:familyId" element={protect(<Family />)} />
        <Route path="/family/:familyId/edit" element={protect(<AddFamily />)} />
        <Route path="/family/:familyId/person/add" element={protect(<PersonForm />)} />
        <Route path="/family/:familyId/visit/add" element={protect(<VisitForm />)} />

        <Route path="/person/:personId/edit" element={protect(<PersonForm />)} />
        <Route path="/visit/:visitId/edit" element={protect(<VisitForm />)} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <BottomNav />
    </>
  );
}

// opening a page starts it at the top, not where the previous page was scrolled to (back / forward keep the browser's own position)
function ScrollToTop() {
  const { pathname } = useLocation();
  const type = useNavigationType();
  trackPath(pathname);   // before the page renders, so its back button already knows where it came from
  useLayoutEffect(() => { if (type !== 'POP') window.scrollTo(0, 0); }, [pathname, type]);
  return null;
}

// the app's pages are the <Routes> inside Shell; the data router (instead of <BrowserRouter>) is what lets a form ask before leaving
function Root() {
  return (
    <>
      <OfflineBanner />
      <ScrollToTop />
      <UpdatePrompt />
      <Shell />
    </>
  );
}
const router = createBrowserRouter([{ path: '*', element: <Root /> }]);

function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}

export default App;
