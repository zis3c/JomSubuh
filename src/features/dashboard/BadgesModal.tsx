import { useCallback, useEffect, useRef, useState } from 'react';
import { Award, Check, Lock, X } from 'lucide-react';
import { useModalTransition } from '@/utils/useModalTransition';
import { iconButtonClass } from '@/styles/theme';
import {
  STREAK_BADGES,
  badgeSurfaceClass,
  badgeTextClass,
  getBadgeProgress,
} from './streakBadges';

interface BadgesModalProps {
  isOpen: boolean;
  onClose: () => void;
  streakDays: number;
  lang: 'ms' | 'en';
  isLight: boolean;
}

export default function BadgesModal({
  isOpen,
  onClose,
  streakDays,
  lang,
  isLight,
}: BadgesModalProps) {
  const { shouldRender, isVisible } = useModalTransition(isOpen);
  const listRef = useRef<HTMLDivElement | null>(null);
  const [moreBelow, setMoreBelow] = useState(false);

  const updateOverflow = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    setMoreBelow(el.scrollTop + el.clientHeight < el.scrollHeight - 2);
  }, []);

  useEffect(() => {
    if (!isOpen || !shouldRender) return;
    const el = listRef.current;
    if (!el) return;
    updateOverflow();
    const observer = new ResizeObserver(updateOverflow);
    observer.observe(el);
    window.addEventListener('resize', updateOverflow);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateOverflow);
    };
  }, [isOpen, shouldRender, updateOverflow]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!shouldRender) return null;

  const { next } = getBadgeProgress(streakDays);
  const unlockedCount = STREAK_BADGES.filter((b) => streakDays >= b.minDays).length;

  return (
    <div
      data-lenis-prevent
      onClick={onClose}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm transition-opacity duration-200 ease-out ${
        isVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="badges-modal-title"
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-sm max-h-[calc(100svh-2rem)] overflow-y-auto overscroll-contain custom-scroll rounded-2xl border p-5 shadow-2xl space-y-4 transition-all duration-200 ease-out ${
          isVisible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 translate-y-2'
        } ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-[#111615] border-white/15 text-zinc-100'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                isLight ? 'bg-emerald-50 text-emerald-600' : 'bg-emerald-500/15 text-emerald-400'
              }`}
            >
              <Award className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 id="badges-modal-title" className="text-sm font-bold tracking-tight truncate">
                {lang === 'ms' ? 'Lencana Subuh' : 'Subuh Badges'}
              </h3>
              <p className="text-[10px] opacity-60 tabular-nums">
                {unlockedCount}/{STREAK_BADGES.length}{' '}
                {lang === 'ms' ? 'diperoleh' : 'unlocked'}
                {next
                  ? ` · ${streakDays}/${next.minDays} ${lang === 'ms' ? 'hari' : 'days'}`
                  : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`p-1.5 rounded-lg border transition-colors ${iconButtonClass(isLight)}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative">
          <div
            ref={listRef}
            onScroll={updateOverflow}
            data-lenis-prevent
            className="custom-scroll max-h-72 overflow-y-auto overscroll-contain touch-pan-y space-y-1.5 pr-1.5"
          >
          {STREAK_BADGES.map((badge) => {
            const unlocked = streakDays >= badge.minDays;
            return (
              <div
                key={badge.level}
                className={`rounded-xl border px-3 py-2.5 flex items-center justify-between gap-3 text-xs ${
                  unlocked
                    ? `${badgeSurfaceClass(badge, isLight)} ${badgeTextClass(badge, isLight)}`
                    : isLight
                    ? 'bg-slate-50/70 border-slate-200 text-slate-400'
                    : 'bg-[#090C0B] border-white/10 text-zinc-500'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border shrink-0 ${
                      unlocked
                        ? `${badgeSurfaceClass(badge, isLight)} ${badgeTextClass(badge, isLight)}`
                        : isLight
                        ? 'bg-white border-slate-200'
                        : 'bg-white/[0.04] border-white/10'
                    }`}
                  >
                    Lv.{badge.level}
                  </span>
                  <span
                    className={`font-bold truncate ${
                      unlocked ? badgeTextClass(badge, isLight) : ''
                    }`}
                  >
                    {lang === 'ms' ? badge.nameMs : badge.nameEn}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[11px] tabular-nums opacity-75">
                    {badge.minDays} {lang === 'ms' ? 'hari' : 'days'}
                  </span>
                  {unlocked ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Lock className="w-3 h-3 opacity-45" />
                  )}
                </div>
              </div>
            );
          })}
          </div>
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 bottom-0 h-9 bg-linear-to-t to-transparent transition-opacity duration-200 ${
              moreBelow ? 'opacity-100' : 'opacity-0'
            } ${isLight ? 'from-white' : 'from-[#111615]'}`}
          />
        </div>
      </div>
    </div>
  );
}
