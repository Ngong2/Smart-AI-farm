export const DONATE_PATH = '/donate';
export const FARMER_DONATE_PATH = '/farmer-dashboard/donate';
export const PARTNERSHIPS_PATH = '/partnerships';
export const FARMER_PARTNERSHIPS_PATH = '/farmer-dashboard/partnerships';
export const LEGACY_FARMER_PLANS_PATH = '/farmer-dashboard/subscription';
export const FARMER_SUPPORT_PATH = '/farmer-dashboard/support';
const farmerReturnPaths = new Set(['/farmer-dashboard', FARMER_DONATE_PATH, FARMER_PARTNERSHIPS_PATH, LEGACY_FARMER_PLANS_PATH, FARMER_SUPPORT_PATH, '/crop/detect', '/crop/history', '/soil', '/weather', '/subscription', DONATE_PATH, PARTNERSHIPS_PATH]);

export function farmerReturnPath(value) {
  if (typeof value !== 'string') return null;
  return farmerReturnPaths.has(value.split('?')[0]) ? value : null;
}

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
}

export function getSignedInRole() {
  if (!localStorage.getItem('token')) return null;
  const role = getStoredUser()?.role;
  return role === 'admin' || role === 'farmer' ? role : null;
}

export function workspaceHome(role) {
  return role === 'admin' ? '/dashboard' : '/farmer-dashboard';
}

export function publicWorkspacePath(role, { pathname, search = '', hash = '' }) {
  const path = pathname.toLowerCase().replace(/\/+$/, '');
  if (role === 'farmer' && (path === '/subscription' || path === DONATE_PATH)) return FARMER_DONATE_PATH + search + hash;
  if (role === 'farmer' && path === PARTNERSHIPS_PATH) return FARMER_PARTNERSHIPS_PATH + search + hash;
  if (role === 'farmer' && path === '/contact') return FARMER_SUPPORT_PATH + search + hash;
  return workspaceHome(role);
}
