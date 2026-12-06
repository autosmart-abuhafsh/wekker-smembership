import React, { Component, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { apiFetch, setAuthToken } from './utils/api.ts';
import type { AuthUser, MemberRecord } from './types.ts';
import { SplashIntro } from './components/SplashIntro.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { AuthViews } from './components/AuthViews.tsx';
import { CustomerPortal } from './components/CustomerPortal.tsx';
import { StaffPortal } from './components/StaffPortal.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';

export type ViewMode = 'landing' | 'login_member' | 'login_owner' | 'register' | 'app';

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFF8E8] px-6 text-center text-[#33231D] dark:bg-[#140C09] dark:text-[#F8EFE4]">
          <h1 className="font-display text-2xl font-extrabold">Terjadi Gangguan Tampilan</h1>
          <p className="mt-2 max-w-md text-sm opacity-80">
            Silakan muat ulang halaman untuk kembali ke Wekker’s Membership System.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-lg bg-[#C62828] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#8E1B1B]"
          >
            Muat Ulang Halaman
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const skipSplash =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [showSplash, setShowSplash] = useState(!skipSplash);
  const [view, setView] = useState<ViewMode>('landing');
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3000);

    apiFetch<{ authenticated: boolean; user: AuthUser | null; member?: MemberRecord | null }>('/api/auth/session', {
      signal: controller.signal,
    })
      .then((res) => {
        if (res && res.authenticated && res.user) {
          setUser(res.user);
          setView('app');
        }
      })
      .catch(() => {
        // On static hosting (e.g. GitHub Pages) or unauthenticated visits, stay cleanly on landing.
      })
      .finally(() => {
        window.clearTimeout(timer);
      });

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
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
    <AppErrorBoundary>
      <MotionConfig reducedMotion="user">
        <AnimatePresence>
          {showSplash && <SplashIntro onComplete={() => setShowSplash(false)} />}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {view === 'app' && user ? (
            <motion.div
              key={`portal-${user.role}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              {user.role === 'customer' ? (
                <CustomerPortal user={user} onLogout={handleLogout} />
              ) : (
                <StaffPortal user={user} onLogout={handleLogout} />
              )}
            </motion.div>
          ) : view === 'login_member' || view === 'login_owner' || view === 'register' ? (
            <motion.div
              key={`auth-${view}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            >
              <AuthViews
                mode={view}
                onSwitchMode={(m) => setView(m)}
                onBackLanding={() => setView('landing')}
                onSuccess={(payload) => {
                  setUser(payload.user);
                  setView('app');
                }}
              />
            </motion.div>
          ) : (
            <motion.div
              key="landing-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              <LandingPage
                onGoRegister={() => setView('register')}
                onGoLoginMember={() => setView('login_member')}
                onGoLoginOwner={() => setView('login_owner')}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <OfflineIndicator />
      </MotionConfig>
    </AppErrorBoundary>
  );
}
