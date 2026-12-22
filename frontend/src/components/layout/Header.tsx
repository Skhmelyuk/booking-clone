import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Bell, Box, Menu, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { messagesApi, type Notice } from '../../services/messagesApi';
import { useLocale } from '../../locale';
import AuthModal from '../auth/AuthModal';
function Notices() {
  const { t } = useLocale();
  const [items, set] = useState<Notice[]>([]);
  const [open, toggle] = useState(false);
  useEffect(() => {
    let active = true;
    const load = () =>
      messagesApi
        .notices()
        .then((v) => {
          if (active) set(v);
        })
        .catch(() => {});
    load();
    const timer = setInterval(load, 8000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  const count = items.filter((i) => !i.is_read).length;
  return (
    <div className="relative">
      <button
        className="line"
        aria-label={t('Notifications')}
        onClick={() => {
          toggle(!open);
          if (!open && count)
            messagesApi
              .markRead()
              .then(() => set(items.map((i) => ({ ...i, is_read: true }))))
              .catch(() => {});
        }}
      >
        <Bell size={19} />
        {count || ''}
      </button>
      {open && (
        <div className="absolute top-9 right-0 panel w-64 max-h-80 overflow-auto z-50 text-slate-900">
          <strong>{t('Notifications')}</strong>
          {items.length === 0 && <p>{t('Nothing here yet')}</p>}
          {items.map((item) => (
            <Link
              key={item.id}
              to={item.target}
              onClick={() => toggle(false)}
              className="block text-xs py-3 border-b"
            >
              <b>{t(item.event)}</b>
              <br />
              {item.title}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
export default function Header() {
  const { user, logout } = useAuth();
  const { t, i18n, unit, change } = useLocale();
  const [modal, show] = useState<'login' | 'register' | null>(null);
  const [menu, setMenu] = useState(false);
  const [status, setStatus] = useState('...');
  useEffect(() => {
    const ping = () =>
      api
        .get('/health/')
        .then(() => setStatus('Online'))
        .catch(() => setStatus('Offline'));
    ping();
    const timer = setInterval(ping, 30000);
    const login = () => show('login');
    window.addEventListener('login', login);
    return () => {
      clearInterval(timer);
      window.removeEventListener('login', login);
    };
  }, []);
  const lang = i18n.language;
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return (
    <>
      <header className="bg-booking-blue text-white relative z-40">
        <div className="max-w-6xl mx-auto px-4 flex items-center justify-between flex-wrap py-4 gap-3">
          <Link className="flex items-center font-extrabold tracking-tight text-xl" to="/">
            <Box className="mr-1 text-booking-yellow" />
            Booking<span className="text-booking-yellow">3D</span>
          </Link>
          <nav
            className={
              (menu ? 'flex' : 'hidden') +
              ' w-full order-last flex-wrap items-center gap-4 text-sm font-semibold xl:flex xl:w-auto xl:order-none'
            }
            onClick={() => setMenu(false)}
          >
            {Object.entries({
              '/search': 'Search',
              '/cabinet': 'My trips',
              '/owner': 'Host',
              '/messages': 'Messages',
            }).map(([url, label]) => (
              <NavLink
                key={url}
                className={({ isActive }) => (isActive ? 'text-booking-yellow' : 'hover:underline')}
                to={url}
              >
                {t(label)}
              </NavLink>
            ))}
            {user?.role === 'ADMIN' && <a href="/admin/">Admin</a>}
          </nav>
          <div className="line text-xs font-semibold">
            <span className="hidden md:inline">API: {status}</span>
            <button
              onClick={() => {
                const v = lang === 'uk' ? 'en' : 'uk';
                localStorage.setItem('lang', v);
                i18n.changeLanguage(v);
              }}
            >
              {lang === 'uk' ? 'EN' : 'UA'}
            </button>
            <select
              className="bg-booking-blue text-white"
              aria-label={t('Currency')}
              value={unit}
              onChange={(e) => change(e.target.value as typeof unit)}
            >
              {['UAH', 'EUR', 'USD'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            {user && <Notices key={user.id} />}
            <button aria-label={t('Menu')} className="xl:hidden" onClick={() => setMenu(!menu)}>
              {menu ? <X /> : <Menu />}
            </button>
          </div>
          <div className="line text-sm max-sm:w-full max-sm:justify-end">
            {user ? (
              <>
                <Link to="/cabinet" className="max-w-48 truncate">
                  {user.first_name || user.email} · {t(user.role)}
                </Link>
                <button onClick={logout}>{t('Sign out')}</button>
              </>
            ) : (
              <>
                <button onClick={() => show('login')}>{t('Sign in')}</button>
                <button
                  className="rounded-lg bg-white text-booking-blue font-bold px-3 py-2"
                  onClick={() => show('register')}
                >
                  {t('Register')}
                </button>
              </>
            )}
          </div>
        </div>
      </header>
      {modal && <AuthModal isOpen onClose={() => show(null)} initialTab={modal} />}
    </>
  );
}
