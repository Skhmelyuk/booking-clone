import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Activity, Building2, Menu, X } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import AuthModal from '../auth/AuthModal';

function Header() {
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<'login' | 'register'>('login');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const { user, isAuthenticated, logout } = useAuth();

  useEffect(() => {
    const checkBackend = async () => {
      try {
        const response = await api.get('/health/');
        setApiOnline(response.data?.status === 'ok');
      } catch {
        setApiOnline(false);
      }
    };

    checkBackend();
    const interval = setInterval(checkBackend, 15000);
    return () => clearInterval(interval);
  }, []);

  const openAuthModal = (tab: 'login' | 'register') => {
    setAuthInitialTab(tab);
    setIsAuthModalOpen(true);
    setMobileMenuOpen(false);
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition ${
      isActive ? 'text-booking-yellow' : 'text-white/90 hover:text-booking-yellow'
    }`;

  return (
    <>
      <header className="sticky top-0 z-40 bg-booking-blue text-white shadow-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4">
          <Link to="/" className="flex items-center gap-2 text-xl font-bold tracking-tight">
            <Building2 className="h-6 w-6 text-booking-yellow" />
            <span>
              Booking<span className="text-booking-yellow">3D</span>
            </span>
          </Link>

          {/* Навігація для десктопу */}
          <nav className="hidden items-center gap-6 md:flex">
            <NavLink to="/" className={navLinkClass}>
              Головна
            </NavLink>
            <NavLink to="/search" className={navLinkClass}>
              Пошук житла
            </NavLink>
            <NavLink to="/cabinet" className={navLinkClass}>
              Мої бронювання
            </NavLink>
            <NavLink to="/owner" className={navLinkClass}>
              Для власників
            </NavLink>
          </nav>

          {/* Права частина (десктоп) */}
          <div className="hidden items-center gap-3 md:flex">
            <div className="flex items-center gap-1.5 rounded-full bg-booking-blue-dark px-3 py-1 text-xs">
              <Activity className="h-3.5 w-3.5 text-gray-300" />
              <span className="text-gray-300">API:</span>
              {apiOnline === null ? (
                <span className="text-gray-400">...</span>
              ) : apiOnline ? (
                <span className="flex items-center font-semibold text-green-400">
                  <span className="mr-1.5 h-2 w-2 animate-pulse rounded-full bg-green-400" />
                  Online
                </span>
              ) : (
                <span className="flex items-center font-semibold text-red-400">
                  <span className="mr-1.5 h-2 w-2 rounded-full bg-red-400" />
                  Offline
                </span>
              )}
            </div>

            {isAuthenticated && user ? (
              <div className="flex items-center gap-3">
                <div className="text-right leading-tight">
                  <div className="text-sm font-semibold">
                    {user.first_name || user.email} {user.last_name}
                  </div>
                  <span className="inline-block rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                    {user.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-booking-blue transition hover:bg-gray-100"
                >
                  Вийти
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="rounded-lg border border-white/80 px-3 py-1.5 text-sm font-semibold transition hover:bg-white/10"
                >
                  Увійти
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('register')}
                  className="rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-booking-blue transition hover:bg-gray-100"
                >
                  Реєстрація
                </button>
              </div>
            )}
          </div>

          {/* Мобільна кнопка меню */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="rounded-lg p-2 text-white hover:bg-white/10 md:hidden"
            aria-label="Відкрити меню"
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {/* Мобільне меню */}
        {mobileMenuOpen && (
          <div className="space-y-3 border-t border-white/15 bg-booking-blue-dark px-4 py-4 md:hidden">
            <div className="flex flex-col gap-2.5">
              <NavLink to="/" onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
                Головна
              </NavLink>
              <NavLink to="/search" onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
                Пошук житла
              </NavLink>
              <NavLink to="/cabinet" onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
                Мої бронювання
              </NavLink>
              <NavLink to="/owner" onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
                Для власників
              </NavLink>
            </div>

            <div className="flex items-center justify-between border-t border-white/15 pt-3">
              <span className="text-xs text-gray-300">
                API: {apiOnline === null ? '...' : apiOnline ? 'Online' : 'Offline'}
              </span>

              {isAuthenticated && user ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold">
                    {user.first_name} ({user.role})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMobileMenuOpen(false);
                    }}
                    className="rounded bg-white px-2.5 py-1 text-xs font-semibold text-booking-blue"
                  >
                    Вийти
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => openAuthModal('login')}
                    className="rounded border border-white px-2.5 py-1 text-xs font-semibold"
                  >
                    Увійти
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthModal('register')}
                    className="rounded bg-white px-2.5 py-1 text-xs font-semibold text-booking-blue"
                  >
                    Реєстрація
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialTab={authInitialTab}
      />
    </>
  );
}

export default Header;
