export const DONATE_PATH = '/donate';
export const PARTNERSHIPS_PATH = '/partnerships';
export const retiredFarmerPages = new Map([
  ['/farmer-dashboard/donate', DONATE_PATH],
  ['/farmer-dashboard/partnerships', PARTNERSHIPS_PATH],
  ['/farmer-dashboard/support', '/contact'],
  ['/farmer-dashboard/subscription', DONATE_PATH],
  ['/subscription', DONATE_PATH],
]);
const farmerReturnPaths = new Set(['/farmer-dashboard', '/crop/detect', '/crop/history', '/soil', '/soil/history', '/weather', DONATE_PATH, PARTNERSHIPS_PATH, '/contact']);

export function farmerReturnPath(value) {
  if (typeof value !== 'string') return null;
  const [path] = value.split(/[?#]/, 1);
  const replacement = retiredFarmerPages.get(path);
  if (replacement) return replacement + value.slice(path.length);
  return farmerReturnPaths.has(path) ? value : null;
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
