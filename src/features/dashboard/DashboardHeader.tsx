import { Crown, RefreshCw, Settings } from 'lucide-react';
import type { AuthUser } from '@/services/apiClient';
import { iconButtonClass } from '@/styles/theme';
import ProfileMenu from './ProfileMenu';

interface DashboardHeaderProps {
  user: AuthUser;
  lang: 'ms' | 'en';
  setLang: (lang: 'ms' | 'en') => void;
  isLight: boolean;
  setIsLight: (val: boolean) => void;
  locating: boolean;
  reminderEnabled: boolean;
  onGoLanding: () => void;
  onRefreshLocation: () => void;
  onToggleReminder: () => void;
  onOpenOwner?: () => void;
  onOpenSettings: () => void;
  onLogout: () => void;
  onUserUpdated: (user: AuthUser) => void;
  onOpenPassport: () => void;
}

export default function DashboardHeader({
  user,
  lang,
  setLang,
  isLight,
  setIsLight,
  locating,
  reminderEnabled,
  onGoLanding,
  onRefreshLocation,
  onToggleReminder,
  onOpenOwner,
  onOpenSettings,
  onLogout,
  onUserUpdated,
  onOpenPassport,
}: DashboardHeaderProps) {
  const iconBtnClass = iconButtonClass(isLight);

  return (
    <header
      className={`shrink-0 pt-[env(safe-area-inset-top)] border-b backdrop-blur-md z-40 ${
        isLight ? 'bg-white/85 border-slate-200' : 'bg-[#090C0B]/85 border-white/10'
      }`}
    >
      <div className="max-w-5xl mx-auto h-14 px-3 sm:px-6 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onGoLanding}
          title={lang === 'ms' ? 'Kembali ke halaman utama' : 'Back to home'}
          className="flex items-center gap-2 hover:opacity-85 transition-opacity shrink-0"
        >
          <img src="/icon.svg" alt="JomSubuh" className="w-7 h-7 rounded-lg shrink-0" />
          <span className="hidden min-[400px]:inline font-bold text-sm tracking-tight">
            Jom<span className="text-emerald-500">Subuh</span>
          </span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <ProfileMenu
            user={user}
            lang={lang}
            setLang={setLang}
            isLight={isLight}
            setIsLight={setIsLight}
            reminderEnabled={reminderEnabled}
            onToggleReminder={onToggleReminder}
            onLogout={onLogout}
            onUserUpdated={onUserUpdated}
            onOpenPassport={onOpenPassport}
          />

          <button type="button"
            onClick={onRefreshLocation}
            disabled={locating}
            title={lang === 'ms' ? 'Kesan semula lokasi & masjid' : 'Refresh location & mosque'}
            aria-label="Refresh location"
            className={`h-8 w-8 rounded-lg border transition-colors inline-flex items-center justify-center ${iconBtnClass}`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${locating ? 'animate-spin text-emerald-500' : ''}`} />
          </button>
          {user.is_owner && onOpenOwner && (
            <button type="button"
              onClick={onOpenOwner}
              title={lang === 'ms' ? 'Pemantau Sistem Pemilik' : 'Owner Inspector'}
              aria-label="Owner Inspector"
              className="h-8 w-8 rounded-lg border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 transition-colors inline-flex items-center justify-center"
            >
              <Crown className="w-3.5 h-3.5" />
            </button>
          )}
          <button type="button"
            onClick={onOpenSettings}
            title={lang === 'ms' ? 'Tetapan' : 'Settings'}
            aria-label="Settings"
            className={`h-8 w-8 rounded-lg border transition-colors inline-flex items-center justify-center ${iconBtnClass}`}
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
