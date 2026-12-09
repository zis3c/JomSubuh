import { Suspense, lazy, useEffect, useState } from 'react';
import Lenis from 'lenis';
import { WifiOff } from 'lucide-react';
import LandingPage from '@/features/landing/LandingPage';
import ErrorPage from '@/components/ErrorPage';
import { fetchCurrentUser, type AuthUser } from '@/services/apiClient';
import { claimActiveTab } from '@/utils/activeTab';

const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'));

const VIEW_KEY = 'jomsubuh_active_view';
const CACHED_USER_KEY = 'jomsubuh_cached_user';
const THEME_KEY = 'jomsubuh_theme';

function readCachedUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(CACHED_USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

function writeCachedUser(u: AuthUser | null): void {
  try {
    if (u) localStorage.setItem(CACHED_USER_KEY, JSON.stringify(u));
    else localStorage.removeItem(CACHED_USER_KEY);
  } catch {
    // Ignore storage quota errors
  }
}

export default function App() {
  const [lang, setLang] = useState<'ms' | 'en'>('ms');
  const [isLight, setIsLight] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'light';
    } catch {
      return false;
    }
  });
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const bg = isLight ? '#F8FAFC' : '#090C0B';
    document.documentElement.classList.toggle('dark', !isLight);
    document.documentElement.style.backgroundColor = bg;
    document.body.style.backgroundColor = bg;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = bg;
    try {
      localStorage.setItem(THEME_KEY, isLight ? 'light' : 'dark');
    } catch {
      // Ignore storage errors
    }
  }, [isLight]);
  const [isNotFound, setIsNotFound] = useState(() => {
    const p = window.location.pathname;
    return p !== '/' && p !== '/index.html';
  });

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);
  const [user, setUser] = useState<AuthUser | null>(readCachedUser);
  const [view, setView] = useState<'landing' | 'dashboard'>(() => {
    try {
      return localStorage.getItem(VIEW_KEY) === 'dashboard' ? 'dashboard' : 'landing';
    } catch {
      return 'landing';
    }
  });

  const updateUser = (next: AuthUser | null) => {
    setUser(next);
    writeCachedUser(next);
  };

  const navigateView = (next: 'landing' | 'dashboard') => {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    fetchCurrentUser().then((u) => {
      if (u) {
        updateUser(u);
      } else {
        updateUser(null);
        navigateView('landing');
      }
    });
  }, []);

  useEffect(() => {
    if (
      view !== 'landing' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, [view]);

  const offlineBanner = !isOnline ? (
    <div
      role="status"
      aria-live="polite"
      className={`w-full px-4 py-2 border-b flex items-center justify-center gap-2 text-xs font-semibold animate-fade-in ${
        isLight
          ? 'bg-amber-50 border-amber-200 text-amber-900'
          : 'bg-amber-950/90 border-amber-500/30 text-amber-300'
      }`}
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {lang === 'ms' ? 'Tiada sambungan internet' : 'No internet connection'}
      </span>
    </div>
  ) : null;

  if (isNotFound) {
    return (
      <>
        {offlineBanner}
        <Suspense fallback={null}>
          <ErrorPage
            code="404"
            lang={lang}
            isLight={isLight}
            onGoHome={() => {
              window.history.replaceState(null, '', '/');
              setIsNotFound(false);
            }}
          />
        </Suspense>
      </>
    );
  }

  if (user && view === 'dashboard') {
    return (
      <div className="fixed inset-0 flex flex-col overflow-hidden overscroll-none">
        {offlineBanner}
        <Suspense fallback={null}>
          <DashboardPage
            user={user}
            onUserUpdated={(u) => updateUser(u)}
            lang={lang}
            setLang={setLang}
            isLight={isLight}
            setIsLight={setIsLight}
            onGoLanding={() => navigateView('landing')}
            onLoggedOut={() => {
              updateUser(null);
              navigateView('landing');
            }}
          />
        </Suspense>
      </div>
    );
  }

  return (
    <>
      {offlineBanner}
      <LandingPage
        user={user}
        lang={lang}
        setLang={setLang}
        isLight={isLight}
        setIsLight={setIsLight}
        onOpenDashboard={() => navigateView('dashboard')}
        onAuthenticated={(u) => {
          claimActiveTab();
          updateUser(u);
          navigateView('dashboard');
        }}
      />
    </>
  );
}
