import { useEffect, useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import type { AuthUser } from '@/services/apiClient';
import LandingHeader from './LandingHeader';
import HeroSection from './HeroSection';
import FeaturesSection from './FeaturesSection';
import TutorialSection from './TutorialSection';
import RulesSection from './RulesSection';
import WhyStrictSection from './WhyStrictSection';
import HadithSection from './HadithSection';
import InstallSection from './InstallSection';
import FaqSection from './FaqSection';
import { smoothScrollToY } from './scroll';

interface LandingPageProps {
  user?: AuthUser | null;
  lang: 'ms' | 'en';
  setLang: (lang: 'ms' | 'en') => void;
  isLight: boolean;
  setIsLight: (val: boolean) => void;
  onOpenDashboard?: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

export default function LandingPage({
  user = null,
  lang,
  setLang,
  isLight,
  setIsLight,
  onOpenDashboard,
  onAuthenticated,
}: LandingPageProps) {
  const progressRef = useRef<HTMLDivElement | null>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);

  useEffect(() => {
    const updateProgress = () => {
      const y = window.scrollY || document.documentElement.scrollTop;
      const h = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const ratio = h > 0 ? Math.min(1, Math.max(0, y / h)) : 0;
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${ratio})`;
      }
      setShowBackToTop(y > 280);
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    updateProgress();
    return () => window.removeEventListener('scroll', updateProgress);
  }, []);

  return (
    <div
      className={`relative isolate overflow-x-clip transition-colors duration-150 ${
        isLight ? 'bg-[#F8FAFC] text-slate-900' : 'bg-[#090C0B] text-zinc-100'
      }`}
    >
      <div className="fixed top-0 left-0 right-0 h-1 z-50 bg-transparent pointer-events-none">
        <div
          ref={progressRef}
          className="h-full w-full origin-left bg-emerald-500"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>

      <LandingHeader
        user={user}
        lang={lang}
        setLang={setLang}
        isLight={isLight}
        setIsLight={setIsLight}
        onOpenDashboard={onOpenDashboard}
        onAuthenticated={onAuthenticated}
      />

      <HeroSection lang={lang} isLight={isLight} />
      <FeaturesSection lang={lang} isLight={isLight} />
      <TutorialSection lang={lang} isLight={isLight} />
      <RulesSection lang={lang} isLight={isLight} />
      <WhyStrictSection lang={lang} isLight={isLight} />
      <HadithSection lang={lang} isLight={isLight} />
      <InstallSection lang={lang} isLight={isLight} />
      <FaqSection lang={lang} isLight={isLight} />

      <footer
        className={`border-t py-6 px-4 sm:px-6 text-[11px] leading-snug ${
          isLight ? 'border-slate-200 text-slate-500' : 'border-white/10 text-zinc-500'
        }`}
      >
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <div className="space-y-1">
            <p>
              <span className={isLight ? 'text-slate-700 font-semibold' : 'text-zinc-300 font-semibold'}>
                JomSubuh
              </span>{' '}
              <span className="opacity-75">{__APP_VERSION__}</span> · {lang === 'ms' ? 'Oleh' : 'By'}{' '}
              <span className={isLight ? 'text-slate-700 font-semibold' : 'text-zinc-300 font-semibold'}>
                Radzi Zamri
              </span>
            </p>
            <p className="text-[10px] opacity-75">
              {lang === 'ms' ? 'Data masjid ' : 'Mosque data '}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
                className="underline decoration-dotted underline-offset-2 hover:text-emerald-500 transition-colors"
              >
                © OpenStreetMap contributors
              </a>
              {' · '}
              {lang === 'ms' ? 'Waktu solat JAKIM' : 'JAKIM prayer times'}
            </p>
          </div>
          <nav aria-label="Footer links" className="flex items-center gap-3 shrink-0 font-medium">
            <a href="/privacy" className="hover:text-emerald-500 transition-colors">
              {lang === 'ms' ? 'Privasi' : 'Privacy'}
            </a>
            <span aria-hidden="true" className="opacity-40">·</span>
            <a href="/terms" className="hover:text-emerald-500 transition-colors">
              {lang === 'ms' ? 'Terma' : 'Terms'}
            </a>
            <span aria-hidden="true" className="opacity-40">·</span>
            <a href="/security" className="hover:text-emerald-500 transition-colors">
              {lang === 'ms' ? 'Keselamatan' : 'Security'}
            </a>
          </nav>
        </div>
      </footer>

      {showBackToTop && (
        <button type="button"
          onClick={() => smoothScrollToY(0)}
          title={lang === 'ms' ? 'Kembali ke atas' : 'Back to top'}
          aria-label="Back to top"
          className={`fixed bottom-5 right-5 z-40 p-2.5 rounded-full border shadow-lg backdrop-blur-md transition-all animate-fade-in ${
            isLight
              ? 'bg-white/95 border-slate-200 hover:bg-slate-100 text-slate-700'
              : 'bg-[#111615]/95 border-white/15 hover:bg-white/10 text-emerald-400'
          }`}
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
