import { useState } from 'react';
import { Award, CheckCircle2, Flame } from 'lucide-react';
import type { AttendanceRecordItem, SubuhSummary } from '@/services/apiClient';
import { cardClass } from '@/styles/theme';
import MonthlySubuhCalendar from './MonthlySubuhCalendar';
import {
  badgeSurfaceClass,
  badgeTextClass,
  type StreakBadgeTier,
} from './streakBadges';

interface RecordsCardProps {
  history: AttendanceRecordItem[];
  summary: SubuhSummary | null;
  currentStreak: number;
  currentBadge: StreakBadgeTier | null;
  nextBadge: StreakBadgeTier | null;
  userName?: string;
  lang: 'ms' | 'en';
  isLight: boolean;
  onOpenBadges: () => void;
}

export default function RecordsCard({
  history,
  summary,
  currentStreak,
  currentBadge,
  nextBadge,
  userName,
  lang,
  isLight,
  onOpenBadges,
}: RecordsCardProps) {
  const [openStat, setOpenStat] = useState<string | null>(null);
  const stats = [
    {
      key: 'current',
      Icon: Flame,
      value: currentStreak,
      label: lang === 'ms' ? 'Streak semasa' : 'Current streak',
      desc:
        lang === 'ms'
          ? 'Bilangan hari Subuh berturut-turut tanpa putus.'
          : 'Consecutive Subuh days without a break.',
    },
    {
      key: 'best',
      Icon: Award,
      value: summary?.longest_streak ?? 0,
      label: lang === 'ms' ? 'Streak terbaik' : 'Best streak',
      desc:
        lang === 'ms' ? 'Rekod streak terpanjang anda.' : 'Your longest streak on record.',
    },
    {
      key: 'verified',
      Icon: CheckCircle2,
      value: summary?.total_verified ?? 0,
      label: lang === 'ms' ? 'Jumlah disahkan' : 'Total verified',
      desc:
        lang === 'ms'
          ? 'Jumlah rekod Subuh yang telah disahkan.'
          : 'Total Subuh records that have been verified.',
    },
  ];
  return (
    <div className={`rounded-2xl border p-3 sm:p-4 flex-1 flex flex-col min-h-0 gap-2 sm:gap-3 ${cardClass(isLight)}`}>
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2.5 shrink-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="text-sm font-bold tracking-tight">
            {lang === 'ms' ? 'Rekod & Lencana Subuh' : 'Subuh Records & Badges'}
          </h2>
          {currentBadge ? (
            <button type="button"
              onClick={onOpenBadges}
              className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${badgeSurfaceClass(currentBadge, isLight)} ${badgeTextClass(currentBadge, isLight)}`}
            >
              Lv.{currentBadge.level} {lang === 'ms' ? currentBadge.nameMs : currentBadge.nameEn}
            </button>
          ) : nextBadge ? (
            <button type="button"
              onClick={onOpenBadges}
              className={`px-2 py-0.5 rounded-full border text-[11px] font-medium ${
                isLight ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-[#090C0B] border-white/10 text-zinc-400'
              }`}
            >
              {currentStreak}/{nextBadge.minDays}{' '}
              {lang === 'ms' ? nextBadge.nameMs : nextBadge.nameEn}
            </button>
          ) : null}
        </div>

        <div className="relative flex items-center gap-1.5">
          {stats.map(({ key, Icon, value, label, desc }) => (
            <button
              key={key}
              type="button"
              aria-label={`${label}: ${value}`}
              aria-expanded={openStat === key}
              onClick={() => setOpenStat((cur) => (cur === key ? null : key))}
              onBlur={() => setOpenStat(null)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setOpenStat(null);
              }}
              className={`group rounded-lg border px-2.5 py-1 text-xs flex items-center gap-1.5 outline-none cursor-pointer transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                isLight
                  ? 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                  : 'bg-[#090C0B] border-white/10 hover:bg-white/[0.04]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 text-emerald-500" />
              <span className="font-bold tabular-nums">{value}</span>
              <div
                role="tooltip"
                style={{ backdropFilter: 'blur(2.5px)', WebkitBackdropFilter: 'blur(2.5px)' }}
                className={`pointer-events-none overflow-hidden absolute top-full right-0 z-20 mt-2 w-44 rounded-xl border p-2.5 text-left transition duration-150 ${
                  openStat === key
                    ? 'translate-y-0 opacity-100'
                    : 'translate-y-1 opacity-0'
                } group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100 ${
                  isLight
                    ? 'bg-white/65 border-slate-900/15 shadow-[0_24px_50px_rgba(15,23,42,0.16),0_4px_12px_rgba(15,23,42,0.08),inset_0_1px_1px_rgba(255,255,255,0.65)]'
                    : 'bg-black/[0.38] border-white/20 shadow-[0_24px_50px_rgba(0,0,0,0.45),0_4px_12px_rgba(0,0,0,0.25),inset_0_1px_1px_rgba(255,255,255,0.2)]'
                }`}
              >
                <div
                  className={`absolute top-0 left-0 right-0 h-7 bg-gradient-to-b pointer-events-none rounded-t-xl ${
                    isLight ? 'from-white/45' : 'from-white/10'
                  } to-transparent`}
                />
                <p className={`relative text-[11px] font-bold ${isLight ? 'text-slate-900' : 'text-zinc-100'}`}>
                  {label}
                </p>
                <p
                  className={`relative mt-0.5 text-[10px] leading-snug ${
                    isLight ? 'text-slate-600' : 'text-zinc-300'
                  }`}
                >
                  {desc}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col">
        <div
          className={`w-full flex-1 flex flex-col rounded-xl border p-3.5 ${
            isLight ? 'bg-slate-50/70 border-slate-200' : 'bg-[#090C0B] border-white/10'
          }`}
        >
          <MonthlySubuhCalendar
            history={history}
            lang={lang}
            isLight={isLight}
            currentStreak={currentStreak}
            badge={currentBadge}
            displayName={userName}
          />
        </div>
      </div>
    </div>
  );
}
