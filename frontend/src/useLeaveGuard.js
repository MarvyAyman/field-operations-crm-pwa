import { useRef } from 'react';
import { useBlocker } from 'react-router-dom';

// Asks before leaving a half-filled form (the header's back arrow, the phone's back button, any link).
//   dirty    true once something was typed
//   allow()  call right before the form's own navigation after saving, so it is not asked again
//   <LeaveDialog guard={guard} onSave={...} />  put it anywhere in the page; «حفظ» runs onSave
export function useLeaveGuard(dirty) {
  const allowed = useRef(false);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !allowed.current && currentLocation.pathname !== nextLocation.pathname);
  const allow = () => { allowed.current = true; };

  return { allow, blocker };
}
