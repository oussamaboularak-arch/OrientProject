import React, { useState, useContext, useEffect } from 'react';
import { AuthContext } from '../utils/AuthContext';
import { validateLogin, initializeUsers } from '../models/User';
import orientIcon from '../assets/styles/orient-logo.ico';
import TrialInfoModal from '../components/TrialInfoModal';
import { useLanguage } from '../utils/LanguageContext';
import LanguageSwitcher from '../components/LanguageSwitcher';

function Login() {
  const { t } = useLanguage();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(true);
  const { login } = useContext(AuthContext);
  const [trialOpen, setTrialOpen] = useState(false);
  const [licenseStatus, setLicenseStatus] = useState(null);

  useEffect(() => {
    initializeUsers();
    (async () => {
      try {
        const s = await window.electronAPI.getLicenseStatus();
        setLicenseStatus(s);
      } catch {}
    })();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const s = licenseStatus || await window.electronAPI.getLicenseStatus();
      if (s.deviceMismatch && !s.activated) {
        setError('Access denied: application copied to another device. Activation required.');
        setTrialOpen(true);
        setIsLoading(false);
        return;
      }
      if (!s.activated && !s.trialOk) {
        setError('Trial expired. Please activate to continue.');
        setTrialOpen(true);
        setIsLoading(false);
        return;
      }
    } catch {}

    if (!username || !password) {
      setError('Please enter both username and password');
      setIsLoading(false);
      return;
    }

    const user = await validateLogin(username, password);
    if (user) {
      login(user.username, user.role);
    } else {
      setError('Invalid username or password');
    }
    setIsLoading(false);
  };

  return (
    <div className="relative flex min-h-screen bg-[#f5f6f8]">
      <aside className="relative hidden w-[44%] flex-col justify-between overflow-hidden bg-[#545863] px-12 py-10 text-white lg:flex xl:px-16">
        <div className="absolute -bottom-36 -right-32 h-[28rem] w-[28rem] rounded-full border border-white/10" aria-hidden="true" />
        <div className="absolute -bottom-24 -right-20 h-[20rem] w-[20rem] rounded-full border border-white/10" aria-hidden="true" />
        <div className="relative">
          <div className="flex items-center gap-4">
            <img src={orientIcon} alt="" className="h-12 w-12 object-contain" />
            <span className="text-xl font-semibold tracking-wide">Orient</span>
          </div>
          <div className="mt-28 max-w-md">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-white/65">
              Orient
            </p>
            <h1 className="text-4xl font-semibold leading-tight xl:text-5xl">
              {t('Welcome to Orient')}
            </h1>
            <p className="mt-5 max-w-sm text-lg leading-relaxed text-white/80">
              {t('Access your management dashboard')}
            </p>
          </div>
        </div>
        <p className="relative text-sm text-white/60">Orient</p>
      </aside>

      <main className="flex min-h-screen flex-1 items-center justify-center px-5 py-7 sm:px-8 lg:px-12">
        <div className="w-full max-w-md">
          <div className="mb-5 flex justify-end">
            <LanguageSwitcher />
          </div>

          <div className="mb-5 flex items-center justify-between lg:hidden">
            <button
              type="button"
              onClick={() => setShowOnboarding(!showOnboarding)}
              aria-expanded={showOnboarding}
              className="rounded-md py-2 text-sm font-medium text-[#4454a6] transition-colors hover:text-[#303d84] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4454a6] focus-visible:ring-offset-2"
            >
              {t(showOnboarding ? 'Hide' : 'Show')} {t('introduction')}
            </button>
          </div>

          {showOnboarding && (
            <section id="mobile-introduction" className="mb-5 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm lg:hidden">
              <p className="text-lg font-semibold text-[#343844]">
                {t('Welcome to Orient')}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                {t('Access your management dashboard')}
              </p>
            </section>
          )}

          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_18px_50px_-24px_rgba(36,43,59,0.28)] sm:p-9">
            <header className="mb-8">
              <div className="mb-6 flex items-center gap-3 lg:hidden">
                <img src={orientIcon} alt="" className="h-10 w-10 object-contain" />
                <span className="text-lg font-semibold text-[#343844]">Orient</span>
              </div>
              <h2 className="text-2xl font-semibold tracking-tight text-[#343844]">
                {t('Sign In')}
              </h2>
            </header>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="login-username" className="mb-2 block text-sm font-medium text-slate-700">
                  {t('Username')}
                </label>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
                    <svg className="h-5 w-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                  <input
                    id="login-username"
                    name="username"
                    type="text"
                    placeholder={t('Enter your username')}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white py-3 pl-11 pr-4 text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#5364bd] focus:outline-none focus:ring-2 focus:ring-[#5364bd]/25"
                    autoComplete="username"
                    autoFocus
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="mb-2 block text-sm font-medium text-slate-700">
                  {t('Password')}
                </label>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
                    <svg className="h-5 w-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <input
                    id="login-password"
                    name="password"
                    type="password"
                    placeholder={t('Enter your password')}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white py-3 pl-11 pr-4 text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#5364bd] focus:outline-none focus:ring-2 focus:ring-[#5364bd]/25"
                    autoComplete="current-password"
                    required
                  />
                </div>
              </div>

              {error && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3">
                  <div className="flex items-center">
                    <svg className="mr-2 h-5 w-5 flex-shrink-0 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span className="text-sm text-red-700">{t(error)}</span>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="flex w-full items-center justify-center space-x-2 rounded-lg bg-[#545863] py-3 font-semibold text-white transition-colors hover:bg-[#424650] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#545863] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" aria-hidden="true">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>{t('Signing in...')}</span>
                  </>
                ) : (
                  <>
                    <span>{t('Sign In')}</span>
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                    </svg>
                  </>
                )}
              </button>
            </form>
          </section>
        </div>
      </main>

      <TrialInfoModal open={trialOpen} onClose={() => setTrialOpen(false)} />
    </div>
  );
}

export default Login;
