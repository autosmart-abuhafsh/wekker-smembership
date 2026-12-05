import React, { useEffect, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { apiFetch, setAuthToken } from './utils/api.ts';
import type { AuthUser, MemberRecord } from './types.ts';
import { SplashIntro } from './components/SplashIntro.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { AuthViews } from './components/AuthViews.tsx';
import { CustomerPortal } from './components/CustomerPortal.tsx';
import { StaffPortal } from './components/StaffPortal.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';

type ViewMode = 'landing' | 'login' | 'register' | 'app';

export default function App() {
  const skipSplash =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [showSplash, setShowSplash] = useState(!skipSplash);
  const [view, setView] = useState<ViewMode>('landing');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    apiFetch<{ authenticated: boolean; user: AuthUser | null; member?: MemberRecord | null }>('/api/auth/session')
      .then((res) => {
        if (res.authenticated && res.user) {
          setUser(res.user);
          setView('app');
        } else {
          setUser(null);
        }
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => {
        setCheckingSession(false);
      });
  }, []);

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    setAuthToken(null);
    setUser(null);
    setView('landing');
  };

  return (
    <>
      <AnimatePresence>
        {showSplash && <SplashIntro onComplete={() => setShowSplash(false)} />}
      </AnimatePresence>

      {!checkingSession && (
        <>
          {view === 'app' && user ? (
            user.role === 'customer' ? (
              <CustomerPortal user={user} onLogout={handleLogout} />
            ) : (
              <StaffPortal user={user} onLogout={handleLogout} />
            )
          ) : view === 'login' || view === 'register' ? (
            <AuthViews
              mode={view}
              onSwitchMode={(m) => setView(m)}
              onBackLanding={() => setView('landing')}
              onSuccess={(payload) => {
                setUser(payload.user);
                setView('app');
              }}
            />
          ) : (
            <LandingPage
              onGoRegister={() => setView('register')}
              onGoLogin={() => setView('login')}
            />
          )}
        </>
      )}

      <OfflineIndicator />
    </>
  );
}
