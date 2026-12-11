import { Link } from 'react-router-dom';
import { FiArrowUpRight, FiMapPin } from 'react-icons/fi';
import { WORK_EMAIL } from '../../utils/constants';
import { DONATE_PATH, PARTNERSHIPS_PATH } from '../../services/session';

const columns = [
  { title: 'Explore', links: [['/about', 'About Smart Farm AI'], ['/services', 'Farm tools'], [PARTNERSHIPS_PATH, 'Partnerships'], [DONATE_PATH, 'Donate']] },
  { title: 'Account', links: [['/login', 'Farmer sign-in'], ['/register', 'Create an account']] },
];

export default function Footer() {
  return (
    <footer className="bg-farm-deep text-farm-surface">
      <div className="mx-auto w-[calc(100%-2rem)] max-w-[1320px] py-11 md:w-[calc(100%-4rem)] xl:w-[calc(100%-7rem)]">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-[1.5fr_1fr_1fr_1.1fr]">
          <div className="col-span-2 md:col-span-1">
            <Link to="/" className="inline-flex items-center gap-3 text-xl font-bold tracking-tight"><img src="/media/brand-mark.png" alt="" width="40" height="40" className="rounded-md" /> Smart Farm AI</Link>
            <p className="mt-4 max-w-xs text-sm leading-6 text-farm-soft">Crop disease checks, soil advice, and local weather forecasts for growers.</p>
          </div>
          {columns.map(({ title, links }) => <div key={title}>
            <h2 className="text-sm font-bold">{title}</h2>
            <ul className="mt-4 space-y-2">{links.map(([to, label]) => <li key={to}><Link className="text-sm text-farm-soft hover:underline" to={to}>{label}</Link></li>)}</ul>
          </div>)}
          <div className="col-span-2 min-w-0 md:col-span-1">
            <h2 className="text-sm font-bold">Contact</h2>
            <p className="mt-4 flex items-center gap-2 text-sm text-farm-soft"><FiMapPin aria-hidden="true" /> Kakuma, Turkana County</p>
            <a href={'mailto:' + WORK_EMAIL} className="mt-2 block text-sm break-all text-farm-soft hover:underline">{WORK_EMAIL}</a>
            <Link className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-farm-accent hover:underline" to="/contact">Contact support <FiArrowUpRight aria-hidden="true" /></Link>
          </div>
        </div>
        <p className="mt-9 border-t border-white/15 pt-6 text-xs text-farm-soft">© {new Date().getFullYear()} Smart Farm AI</p>
      </div>
    </footer>
  );
}
