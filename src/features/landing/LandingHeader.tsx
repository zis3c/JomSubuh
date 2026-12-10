import { Moon, Sun } from 'lucide-react';
import type { AuthUser } from '@/services/apiClient';
import GoogleSignInButton from '@/features/auth/GoogleSignInButton';
import { iconButtonClass, mutedTextClass } from '@/styles/theme';
import { scrollToSection, smoothScrollToY } from './scroll';

interface LandingHeaderProps {
  user?: AuthUser | null;
  lang: 'ms' | 'en';
  setLang: (lang: 'ms' | 'en') => void;
  isLight: boolean;
  setIsLight: (val: boolean) => void;
  onOpenDashboard?: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

const NAV_ITEMS = [
  { id: 'features', ms: 'Ciri', en: 'Features' },
  { id: 'tutorial', ms: 'Tutorial', en: 'Tutorial' },
  { id: 'rules', ms: 'Syarat', en: 'Rules' },
  { id: 'why-strict', ms: 'Prinsip', en: 'Principle' },
  { id: 'hadith', ms: 'Hadis', en: 'Hadith' },
  { id: 'install', ms: 'Pasang', en: 'Install' },
  { id: 'faq', ms: 'FAQ', en: 'FAQ' },
] as const;

export default function LandingHeader({
  user = null,
  lang,
  setLang,
  isLight,
  setIsLight,
  onOpenDashboard,
  onAuthenticated,
}: LandingHeaderProps) {
  const mutedText = mutedTextClass(isLight);
  const iconBtnClass = iconButtonClass(isLight);
  const fullName = user?.display_name?.trim() || user?.email || '';
  const mobileName = fullName.split(/\s+/)[0];
  const initials = (user?.display_name || user?.email || 'J').slice(0, 1).toUpperCase();

  return (
    <header
      className={`sticky top-0 z-40 pt-[env(safe-area-inset-top)] backdrop-blur-md border-b ${
        isLight ? 'bg-white/85 border-slate-200' : 'bg-[#090C0B]/85 border-white/10'
      }`}
    >
      <div className="relative max-w-6xl mx-auto h-14 px-4 sm:px-6 flex items-center">
        <a
          href="#hero"
          onClick={(e) => {
            e.preventDefault();
            smoothScrollToY(0);
          }}
          className="flex items-center gap-2 shrink-0"
        >
          <img src="/icon.svg" alt="JomSubuh" className="w-7 h-7 rounded-lg shrink-0" />
          <span className="hidden sm:inline font-bold text-sm tracking-tight">
            Jom<span className="text-emerald-500">Subuh</span>
          </span>
        </a>

        <nav
          className={`hidden lg:flex absolute left-1/2 -translate-x-1/2 items-center justify-center gap-5 whitespace-nowrap text-xs font-medium ${mutedText}`}
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                scrollToSection(item.id);
              }}
              className="hover:text-emerald-500 transition-colors"
            >
              {item[lang]}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 ml-auto">
          <button type="button"
            onClick={() => setLang(lang === 'ms' ? 'en' : 'ms')}
            className={`h-8 px-2 sm:px-2.5 rounded-lg text-[11px] font-semibold border transition-colors inline-flex items-center justify-center ${iconBtnClass}`}
          >
            {lang === 'ms' ? 'EN' : 'BM'}
          </button>
          <button type="button"
            onClick={() => setIsLight(!isLight)}
            aria-label="Toggle theme"
            className={`h-8 w-8 rounded-lg border transition-colors inline-flex items-center justify-center ${iconBtnClass}`}
          >
            {isLight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          </button>
          {user ? (
            <button type="button"
              onClick={onOpenDashboard}
              title={fullName}
              className={`h-8 px-2 sm:px-2.5 rounded-lg border text-[11px] sm:text-xs font-semibold transition-colors inline-flex items-center gap-1.5 max-w-[110px] sm:max-w-[220px] ${iconBtnClass}`}
            >
              {user.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={user.display_name || 'Profile'}
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded-full object-cover shrink-0"
                />
              ) : (
                <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-500 text-[10px] font-bold flex items-center justify-center shrink-0">
                  {initials}
                </span>
              )}
              <span className="truncate sm:hidden">{mobileName}</span>
              <span className="hidden truncate sm:inline">{fullName}</span>
            </button>
          ) : (
            <GoogleSignInButton
              mode="signin"
              onSuccess={onAuthenticated}
              lang={lang}
              isLight={isLight}
            />
          )}
        </div>
      </div>
    </header>
  );
}
