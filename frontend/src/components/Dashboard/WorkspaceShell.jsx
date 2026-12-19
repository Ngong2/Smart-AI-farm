import { createElement } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiActivity, FiBarChart2, FiCamera, FiClock, FiCloudRain, FiCreditCard, FiGrid, FiInbox, FiLayers, FiLink, FiLogOut, FiMail, FiUsers } from 'react-icons/fi';
import { authAPI } from '../../services/api';
import MobileMenu from '../Layout/MobileMenu';
import { getStoredUser, workspaceHome } from '../../services/session';
import './workspace.css';

const farmerLinks = [
  ['/farmer-dashboard', 'Overview', FiGrid], ['/farmer-dashboard?view=reports', 'Report analytics', FiBarChart2],
  ['/crop/detect', 'Crop disease', FiCamera],
  ['/crop/history', 'Crop history', FiActivity], ['/soil', 'Soil & crop matching', FiLayers],
  ['/soil/history', 'Soil history', FiClock],
  ['/weather', 'Weather', FiCloudRain],
  ['/farmer-dashboard?view=inbox', 'Inbox', FiInbox],
];

const adminLinks = [
  ['/dashboard', 'Overview', FiGrid], ['/dashboard?view=farmers', 'Farmers', FiUsers],
  ['/dashboard?view=weather', 'Weather monitor', FiCloudRain],
  ['/dashboard?view=reports', 'Report analytics', FiBarChart2],
  ['/dashboard?view=messages', 'Announcements', FiMail], ['/dashboard?view=support', 'Support inbox', FiInbox],
  ['/dashboard?view=partners', 'Partner organizations', FiLink],
  ['/dashboard?view=payments', 'Payments', FiCreditCard],
];

export default function WorkspaceShell({ role, children }) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const links = role === 'admin' ? adminLinks : farmerLinks;
  const active = links.find(([path]) => path === pathname + search) || links.find(([path]) => path === pathname);
  const storedName = getStoredUser()?.name;
  const name = role === 'admin' && storedName === 'SMART FARM Admin' ? 'Smart Farm AI Admin' : storedName;
  const signOut = () => {
    authAPI.logout();
    navigate(role === 'admin' ? '/Admin' : '/', { replace: true });
  };
  const title = role === 'admin' ? 'Administration' : 'Farmer workspace';
  const brand = (
    <Link to={workspaceHome(role)} aria-label="Workspace overview" className="workspace-brand">
      <img src="/media/brand-mark.png" alt="" width="40" height="40" />
      <strong>Smart Farm AI</strong>
    </Link>
  );
  const navigation = (
    <nav aria-label={role === 'admin' ? 'Admin navigation' : 'Farm navigation'}>
      {links.map(([to, label, Icon]) => <Link to={to} key={to} aria-current={active?.[0] === to ? 'page' : undefined}>{createElement(Icon, { 'aria-hidden': true })}{label}</Link>)}
    </nav>
  );

  return (
    <div className={role === 'admin' ? 'workspace workspace-admin' : 'workspace'}>
      <aside className="workspace-sidebar">
        {brand}
        {navigation}
      </aside>
      <div className="workspace-body">
        <header className="workspace-top">
          {brand}
          <span>{title} <span aria-hidden="true">/</span> <strong>{active?.[1] || 'Overview'}</strong></span>
          <div className="workspace-account">
            {typeof name === 'string' && name && <span className="workspace-account-name" title={name}><span aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span><strong>{name}</strong></span>}
            <button type="button" className="workspace-icon-button" onClick={signOut} aria-label="Sign out" title="Sign out"><FiLogOut aria-hidden="true" /></button>
            <MobileMenu title={title}>
              {navigation}
              <div className="workspace-mobile-account">
                {name}
                <button type="button" onClick={signOut}><FiLogOut aria-hidden="true" /> Sign out</button>
              </div>
            </MobileMenu>
          </div>
        </header>
        <main className="workspace-main" id="workspace-content">{children}</main>
      </div>
    </div>
  );
}
