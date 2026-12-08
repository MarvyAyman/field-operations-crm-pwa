import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import BottomSheet from './BottomSheet.jsx';

// Confirmation for deleting a street / building together with everything inside it (admins with the delete power only)
export default function DeleteTreeSheet({ title, lines, confirmLabel, onConfirm, onClose }) {
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <BottomSheet title={title} onClose={onClose}>
      {(close) => (
        <div className="space-y-3 pb-1 text-right">
          <div className="flex items-start gap-3 rounded-2xl bg-red-50 p-4 text-red-700">
            <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0" />
            <div className="space-y-1">
              <p className="font-bold">سيتم حذف كل ما يلي:</p>
              <ul className="list-disc pr-5 text-sm">{lines.map((l) => <li key={l}>{l}</li>)}</ul>
            </div>
          </div>
          <label className="flex items-center gap-3 rounded-xl border border-gray-200 p-3">
            <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} className="h-5 w-5 accent-red-600" />
            <span className="text-sm font-bold text-navy">أفهم أنه لا يمكن التراجع عن الحذف</span>
          </label>
          <button
            type="button" disabled={!sure || busy}
            onClick={async () => { setBusy(true); await onConfirm(); close(); }}
            className="w-full rounded-xl bg-red-600 p-4 font-bold text-white disabled:opacity-40"
          >
            {confirmLabel}
          </button>
          <button type="button" onClick={close} className="w-full rounded-xl bg-gray-100 p-4 font-bold text-navy">إلغاء</button>
        </div>
      )}
    </BottomSheet>
  );
}
