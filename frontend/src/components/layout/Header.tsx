import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Bell, Heart, Menu, X, Globe2, UserRound, MessagesSquare, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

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
        className="round-action"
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
        {count > 0 && <small>{count}</small>}
      </button>
      {open && (
        <div className="notices panel max-h-80 overflow-auto z-50">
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

  const { pathname, search } = useLocation();
  const lang = i18n.language;
  useEffect(() => {
    const login = () => show('login');
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        show(null);
        setMenu(false);
      }
    };
    window.addEventListener('login', login);
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('login', login);
      window.removeEventListener('keydown', escape);
    };
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    setMenu(false);
  }, [pathname, search]);
  const language = () => {
    const v = lang === 'uk' ? 'en' : 'uk';
    localStorage.setItem('lang', v);
    i18n.changeLanguage(v);
  };
  return (
    <>
      <header className="shell site-header">
        <Link className="brand" to="/">
          <img width="122" height="41" alt="HOMIQ" src="/homiq/brand.webp" />
        </Link>
        <nav
          id="pages"
          className={menu ? 'main-nav expanded' : 'main-nav'}
          onClick={() => setMenu(false)}
        >
          <NavLink to="/search" className={pathname === '/' ? 'active' : undefined}>
            {t('Explore stays')}
          </NavLink>
          <NavLink to="/cabinet" className={pathname === '/cabinet' && !search ? 'active' : 'trips'}>
            {t('My trips')}
          </NavLink>
          <NavLink to="/owner">{t(user?.role === 'OWNER' ? 'Host' : 'For hosts')}</NavLink>
          <Link className="compact" to="/cabinet?tab=favorites">
            {t('favorites')}
          </Link>
          <NavLink className="compact" to="/messages">
            {t('Messages')}
          </NavLink>
          {user?.role === 'ADMIN' && <a href="/admin/">{t('ADMIN')}</a>}
          {!user && (
            <button className="compact" onClick={() => show('register')}>
              {t('Register')}
            </button>
          )}
        </nav>
        <div className="nav-actions">
          <button className="action" onClick={language} title={lang === 'uk' ? 'English' : 'Українська'}>
            <Globe2 size={18} />
            {lang === 'uk' ? 'EN' : 'UA'}
          </button>
          <select
            className="currency"
            aria-label={t('Currency')}
            value={unit}
            onChange={(e) => change(e.target.value as typeof unit)}
          >
            {['UAH', 'EUR', 'USD'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <span className="divider" />
          <Link
            className="round-action favorite-btn"
            title={t('favorites')}
            aria-label={t('favorites')}
            to="/cabinet?tab=favorites"
          >
            <Heart size={22} fill={search === '?tab=favorites' ? 'currentColor' : 'none'} />
          </Link>
          {user ? (
            <>
              <Link
                className="round-action desktop"
                aria-label={t('Messages')}
                title={t('Messages')}
                to="/messages"
              >
                <MessagesSquare size={21} />
              </Link>
              <Notices key={user.id} />
              <Link className="btn profile-link" to="/cabinet?tab=profile" aria-label={t('profile')}>
                <UserRound size={19} />
                <span className="truncate max-w-24">{user.first_name || user.email}</span>
              </Link>
              <button
                className="round-action"
                title={t('Sign out')}
                aria-label={t('Sign out')}
                onClick={logout}
              >
                <LogOut size={19} />
                <span className="sr-only">{t('Sign out')}</span>
              </button>
            </>
          ) : (
            <>
              <button className="desktop" onClick={() => show('register')}>
                {t('Register')}
              </button>
              <button
                className="btn profile-link"
                aria-label={t('Sign in')}
                onClick={() => show('login')}
              >
                <UserRound size={19} />
                <span>{t('Sign in')}</span>
              </button>
            </>
          )}
          <button
            className="round-action compact"
            aria-label={t('Menu')}
            aria-expanded={menu}
            aria-controls="pages"
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      {modal && <AuthModal isOpen onClose={() => show(null)} initialTab={modal} />}
    </>
  );
}
