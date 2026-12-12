import { Routes, Route, Navigate } from 'react-router-dom';
import DeskLayout from './components/DeskLayout.jsx';
import DeskToday from './pages/DeskToday.jsx';
import DeskFamilies from './pages/DeskFamilies.jsx';
import DeskArea from './pages/DeskArea.jsx';
import DeskFamily from './pages/DeskFamily.jsx';
import DeskVisits from './pages/DeskVisits.jsx';
import DeskLog from './pages/DeskLog.jsx';

// Everything a call-center member can open (desktop only). Any other address goes to the daily report.
export default function DeskApp() {
  return (
    <Routes>
      <Route path="/desk" element={<DeskLayout />}>
        <Route index element={<DeskToday />} />
        <Route path="families" element={<DeskFamilies />} />
        <Route path="areas/:areaId" element={<DeskArea />} />
        <Route path="visits" element={<DeskVisits />} />
        <Route path="family/:familyId" element={<DeskFamily />} />
        <Route path="log" element={<DeskLog />} />
      </Route>
      <Route path="*" element={<Navigate to="/desk" replace />} />
    </Routes>
  );
}
