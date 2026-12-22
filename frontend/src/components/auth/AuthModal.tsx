import { useLocale } from '../../locale';
import React, { useEffect, useState, useRef } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { RegisterPayload, UserRole } from '../../types/auth';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'login' | 'register';
}

const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, initialTab = 'login' }) => {
  const { t } = useLocale();
  const { login, register, googleLogin } = useAuth();

  const [activeTab, setActiveTab] = useState<'login' | 'register'>(initialTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [role, setRole] = useState<UserRole>('USER');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setError('');
    }
  }, [isOpen, initialTab]);

  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!isOpen || !element) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    element.showModal();
    element.querySelector('input')?.focus();
    return () => {
      element.close();
      document.body.style.overflow = overflow;
    };
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  const extractErrorMessage = (err: unknown): string => {
    const maybeAxios = err as { response?: { data?: Record<string, unknown> } };
    const data = maybeAxios?.response?.data;
    if (!data) {
      return t('Request failed');
    }
    if (typeof data.detail === 'string') return data.detail;
    if (typeof data.error === 'string') return data.error;
    const firstKey = Object.keys(data)[0];
    if (firstKey) {
      const val = data[firstKey];
      if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
      if (typeof val === 'string') return val;
    }
    return t('Request failed');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (activeTab === 'login') {
        await login(email, password);
      } else {
        if (password !== passwordConfirm) {
          setError(t('Passwords do not match'));
          setLoading(false);
          return;
        }

        const data: RegisterPayload = {
          email,
          password,
          password_confirm: passwordConfirm,
          first_name: firstName,
          last_name: lastName,
          role,
        };

        await register(data);
      }

      onClose();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <dialog
      ref={dialog}
      onCancel={onClose}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const items = event.currentTarget.querySelectorAll<HTMLElement>(
          'button:enabled, input:enabled, select:enabled, iframe',
        );
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && event.target === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && event.target === last) {
          event.preventDefault();
          first.focus();
        }
      }}
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-labelledby="login-title"
      className="login-dialog fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
    >
      <div className="panel max-h-[94dvh] overflow-auto w-full max-w-md relative">
        <img src="/homiq/brand.webp" alt="HOMIQ" className="mx-auto w-28 mb-4" />
        <div className="mb-4 flex items-center justify-between">
          <h2 id="login-title" className="title text-center w-full">
            {activeTab === 'login' ? t('Sign in to HOMIQ') : t('Create account')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="round-action dismiss"
            aria-label={t('Close')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="auth-tabs mb-5 flex">
          <button
            type="button"
            onClick={() => {
              setActiveTab('login');
              setError('');
            }}
            className={`flex-1 py-2.5 text-sm font-semibold transition ${
              activeTab === 'login'
                ? 'border-b-2 border-booking-blue text-booking-blue'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            {t('Sign in')}
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('register');
              setError('');
            }}
            className={`flex-1 py-2.5 text-sm font-semibold transition ${
              activeTab === 'register'
                ? 'border-b-2 border-booking-blue text-booking-blue'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            {t('Register')}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="fields">
          {activeTab === 'register' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  aria-label={t('First name')}
                  placeholder={t('First name')}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 p-2.5 text-sm outline-none focus:border-booking-blue"
                  required
                />
                <input
                  type="text"
                  aria-label={t('Last name')}
                  placeholder={t('Last name')}
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 p-2.5 text-sm outline-none focus:border-booking-blue"
                  required
                />
              </div>

              <div>
                <label htmlFor="account-type" className="mb-1 block text-xs font-semibold text-gray-600">
                  {t('Account type')}
                </label>
                <select
                  id="account-type"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full rounded-lg border border-gray-300 bg-white p-2.5 text-sm outline-none focus:border-booking-blue"
                >
                  <option value="USER">{t('Guest')}</option>
                  <option value="OWNER">{t('Host')}</option>
                </select>
              </div>
            </>
          )}

          <input
            type="email"
            placeholder="Email"
            autoComplete="email"
            aria-label="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-gray-300 p-2.5 text-sm outline-none focus:border-booking-blue"
            required
          />

          <input
            type="password"
            autoComplete={activeTab === 'login' ? 'current-password' : 'new-password'}
            aria-label={t('Password')}
            placeholder={t('Password')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-gray-300 p-2.5 text-sm outline-none focus:border-booking-blue"
            required
          />

          {activeTab === 'register' && (
            <input
              type="password"
              autoComplete="new-password"
              aria-label={t('Repeat password')}
              placeholder={t('Repeat password')}
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              className="w-full rounded-lg border border-gray-300 p-2.5 text-sm outline-none focus:border-booking-blue"
              required
            />
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700"
            >
              {error}
            </div>
          )}

          <button type="submit" disabled={loading} className="btn">
            {loading ? t('Please wait') : activeTab === 'login' ? t('Sign in') : t('Sign up')}
          </button>
        </form>

        {import.meta.env.VITE_GOOGLE_CLIENT_ID && (
          <>
            <div className="my-4 flex items-center gap-3 text-xs text-gray-400">
              <div className="h-px flex-1 bg-gray-200" />
              <span>{t('or')}</span>
              <div className="h-px flex-1 bg-gray-200" />
            </div>

            <div className="flex justify-center">
              <GoogleLogin
                onSuccess={async (response) => {
                  if (response.credential) {
                    try {
                      await googleLogin(response.credential);
                      onClose();
                    } catch {
                      setError(t('Google sign-in failed'));
                    }
                  }
                }}
                onError={() => {
                  setError(t('Google sign-in failed'));
                }}
              />
            </div>
          </>
        )}
      </div>
    </dialog>
  );
};

export default AuthModal;
