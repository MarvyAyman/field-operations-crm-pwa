import { useAuth } from './auth.jsx';

// The church's own app name and logo (set per church in the database). Empty = the default ones.
export const DEFAULT_BRAND = { name: 'الافتقاد الميداني', logo: '/church-visitation-logo.svg' };
const KEY = 'church-brand';

export function brandOf(user) {
  const c = user?.church || {};
  return { name: c.app_name || DEFAULT_BRAND.name, logo: c.logo_url || DEFAULT_BRAND.logo };
}

// The login page has no user yet, so it shows the brand of the last church that signed in on this device.
export function rememberedBrand() {
  try {
    const b = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (b?.name) return { name: b.name, logo: b.logo || DEFAULT_BRAND.logo };
  } catch { /* storage blocked */ }
  return DEFAULT_BRAND;
}

export function useBranding() {
  const { user } = useAuth();
  const brand = brandOf(user);
  if (user) { try { localStorage.setItem(KEY, JSON.stringify(brand)); } catch { /* storage blocked */ } }
  return brand;
}

// If the logo link is broken or offline-unreachable, fall back to the default logo
export const logoFallback = (e) => {
  if (!e.currentTarget.src.endsWith(DEFAULT_BRAND.logo)) e.currentTarget.src = DEFAULT_BRAND.logo;
};
