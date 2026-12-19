import { Link, NavLink } from 'react-router-dom';
import { FiArrowUpRight } from 'react-icons/fi';
import MobileMenu from './MobileMenu';
import { DONATE_PATH, PARTNERSHIPS_PATH, getStoredUser } from '../../services/session';

const links = [['/', 'Home'], ['/services', 'Farm tools'], ['/about', 'About'], [PARTNERSHIPS_PATH, 'Partnerships'], ['/contact', 'Contact']];
const linkClass = ({ isActive }) =>
  'rounded px-2 py-2 text-sm font-semibold hover:text-white focus-visible:outline-2 focus-visible:outline-farm-accent ' + (isActive ? 'text-farm-accent underline decoration-farm-accent decoration-2 underline-offset-7' : 'text-farm-surface');

export default function Navbar() {
  const signedIn = Boolean(localStorage.getItem('token'));
  const workspace = getStoredUser()?.role === 'admin' ? '/dashboard' : '/farmer-dashboard';
  const navigation = links.map(([to, label]) => <NavLink to={to} end={to === '/'} className={linkClass} key={to}>{label}</NavLink>);
  const donateAction = <Link to={DONATE_PATH} className="inline-flex w-fit rounded-md border border-farm-accent px-4 py-2.5 text-sm font-bold text-farm-accent hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-farm-accent">Donate</Link>;
  const accountAction = (
    <Link to={signedIn ? workspace : '/login'} className="inline-flex w-fit items-center gap-2 rounded-md bg-farm-accent px-4 py-2.5 text-sm font-bold text-farm-ink hover:bg-farm-accent-hover focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-farm-accent">
      {signedIn ? 'Workspace' : 'Sign in'} <FiArrowUpRight aria-hidden="true" />
    </Link>
  );

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/15 bg-farm-forest text-farm-surface">
      <div className="mx-auto flex h-16 w-[calc(100%-2rem)] max-w-[1320px] items-center justify-between gap-4 md:w-[calc(100%-4rem)] lg:h-[72px] xl:w-[calc(100%-7rem)]">
        <Link to="/" className="inline-flex shrink-0 items-center gap-2.5" aria-label="Smart Farm AI home">
          <img src="/media/brand-mark.png" alt="" width="42" height="42" className="rounded-md" />
          <strong className="whitespace-nowrap text-xl leading-none tracking-tight">Smart Farm AI</strong>
        </Link>
        <nav aria-label="Main navigation" className="hidden items-center gap-2 lg:flex xl:gap-5">{navigation}</nav>
        <div className="hidden items-center gap-2 lg:flex">{donateAction}{accountAction}</div>
        <MobileMenu title="Smart Farm AI">
          <nav aria-label="Mobile navigation">{navigation}</nav>
          <div className="mt-6 flex flex-wrap gap-3">{accountAction}{donateAction}</div>
        </MobileMenu>
      </div>
    </header>
  );
}
