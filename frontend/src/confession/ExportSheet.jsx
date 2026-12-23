import { useState } from 'react';
import { Download } from 'lucide-react';
import BottomSheet from '../components/BottomSheet.jsx';

// Export to Excel. Name, last confession and the count are always there; address and phone are optional.
export default function ExportSheet({ total, onExport, onClose }) {
  const [opt, setOpt] = useState({ address: false, phone: false });
  const [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); try { await onExport(opt); onClose(); } finally { setBusy(false); } };
  return (
    <BottomSheet title="تصدير إلى Excel" onClose={onClose}>
      <div className="space-y-4 pb-2">
        <p className="text-sm text-gray-600">الأعمدة الأساسية: الاسم، تاريخ آخر اعتراف، عدد الاعترافات في الفترة، وكل تواريخ الاعتراف داخل الفترة التي اخترتها ({total} اسم).</p>
        {[['address', 'إضافة العنوان'], ['phone', 'إضافة التليفون']].map(([k, label]) => (
          <label key={k} className="flex items-center gap-3 bg-white border rounded-xl p-3 font-bold text-navy">
            <input type="checkbox" className="w-5 h-5 accent-maroon" checked={opt[k]} onChange={(e) => setOpt({ ...opt, [k]: e.target.checked })} /> {label}
          </label>
        ))}
        <button type="button" disabled={busy || total === 0} onClick={go} className="w-full bg-maroon text-white font-bold p-3.5 rounded-xl flex items-center justify-center gap-2 disabled:opacity-50">
          <Download className="w-5 h-5 text-gold" /> {busy ? 'جارٍ التجهيز...' : 'تنزيل الملف'}
        </button>
      </div>
    </BottomSheet>
  );
}
