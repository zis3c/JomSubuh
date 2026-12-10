import { X } from 'lucide-react';
import type { AuthUser, SubuhSummary } from '@/services/apiClient';
import { iconButtonClass } from '@/styles/theme';
import { useModalTransition } from '@/utils/useModalTransition';
import {
  badgeSurfaceClass,
  badgeTextClass,
  type StreakBadgeTier,
} from './streakBadges';

interface StreakPassportModalProps {
  isOpen: boolean;
  user: AuthUser;
  summary: SubuhSummary | null;
  currentStreak: number;
  currentBadge: StreakBadgeTier | null;
  nextBadge: StreakBadgeTier | null;
  lang: 'ms' | 'en';
  isLight: boolean;
  onClose: () => void;
}

export default function StreakPassportModal({
  isOpen,
  user,
  summary,
  currentStreak,
  currentBadge,
  nextBadge,
  lang,
  isLight,
  onClose,
}: StreakPassportModalProps) {
  const { shouldRender, isVisible } = useModalTransition(isOpen);

  if (!shouldRender) return null;

  const initials = (user.display_name || user.email || 'J').slice(0, 1).toUpperCase();
  const iconBtnClass = iconButtonClass(isLight);

  return (
    <div
      className={`fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 transition-opacity duration-200 ease-out ${
        isVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-sm rounded-2xl border p-5 shadow-2xl space-y-4 transition-all duration-200 ease-out ${
          isVisible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 translate-y-2'
        } ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-[#111615] border-white/15 text-zinc-100'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {user.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.display_name || 'Profile'}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-xl object-cover border border-emerald-500/30 shrink-0"
              />
            ) : (
              <span className="w-12 h-12 rounded-xl bg-emerald-500/20 text-emerald-500 text-base font-extrabold flex items-center justify-center shrink-0">
                {initials}
              </span>
            )}
            <div className="min-w-0">
              <p className="text-sm font-extrabold truncate">{user.display_name}</p>
              <p className={`text-xs truncate ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
                {user.occupation || (lang === 'ms' ? 'Jemaah Subuh' : 'Subuh Regular')}
              </p>
            </div>
          </div>
          <button type="button"
            onClick={onClose}
            aria-label="Close"
            className={`p-1.5 rounded-lg border transition-colors ${iconBtnClass}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div
            className={`rounded-xl border p-3 text-center ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#090C0B] border-white/10'
            }`}
          >
            <p className="text-lg font-extrabold text-emerald-500 tabular-nums">{currentStreak}</p>
            <p className="text-[11px] leading-tight mt-0.5 opacity-70">
              {lang === 'ms' ? 'Streak Semasa' : 'Current Streak'}
            </p>
          </div>
          <div
            className={`rounded-xl border p-3 text-center ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#090C0B] border-white/10'
            }`}
          >
            <p className="text-lg font-extrabold tabular-nums">{summary?.longest_streak ?? 0}</p>
            <p className="text-[11px] leading-tight mt-0.5 opacity-70">
              {lang === 'ms' ? 'Rekod Tertinggi' : 'Best Record'}
            </p>
          </div>
          <div
            className={`rounded-xl border p-3 text-center ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#090C0B] border-white/10'
            }`}
          >
            <p className="text-lg font-extrabold tabular-nums">{summary?.total_verified ?? 0}</p>
            <p className="text-[11px] leading-tight mt-0.5 opacity-70">
              {lang === 'ms' ? 'Jumlah Hadir' : 'Total Attended'}
            </p>
          </div>
        </div>

        <div
          className={`rounded-xl border p-3 text-xs flex items-center justify-between ${
            currentBadge
              ? `${badgeSurfaceClass(currentBadge, isLight)} ${badgeTextClass(currentBadge, isLight)}`
              : isLight
              ? 'bg-slate-50 border-slate-200 text-slate-600'
              : 'bg-[#090C0B] border-white/10 text-zinc-300'
          }`}
        >
          <span className="font-bold">
            {currentBadge
              ? `Lv.${currentBadge.level} ${lang === 'ms' ? currentBadge.nameMs : currentBadge.nameEn}`
              : lang === 'ms'
              ? 'Belum ada lencana'
              : 'No badge yet'}
          </span>
          {nextBadge && (
            <span className="text-[11px] opacity-80 tabular-nums">
              {currentStreak}/{nextBadge.minDays} {lang === 'ms' ? 'hari' : 'days'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
