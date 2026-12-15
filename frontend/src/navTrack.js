// the page the user came from, so the floating back button can say where it goes
const nav = { prev: null, cur: null };
export const trackPath = (pathname) => { if (pathname !== nav.cur) { nav.prev = nav.cur; nav.cur = pathname; } };
const NAMES = { '/communion': 'المتناولون', '/follow-up': 'مواعيدي', '/my-children': 'سجل الاعتراف' };
// null = no floating button: the breadcrumbs at the top already lead back through the area / street / building pages
export const backLabel = () => NAMES[nav.prev] || (nav.prev?.startsWith('/agenda') ? 'الموعد' : null);
