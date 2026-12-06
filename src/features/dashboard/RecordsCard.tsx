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
  onOpenSettings: () => void;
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
  onOpenSettings,
}: RecordsCardProps) {
  const challengeTarget = 40;
  const challengeCount = Math.min(challengeTarget, currentStreak);
  const challengePct = Math.round((challengeCount / challengeTarget) * 100);
  return (
    <div className={`rounded-2xl border p-3 sm:p-4 flex-1 flex flex-col min-h-0 gap-2 sm:gap-3 ${cardClass(isLight)}`}>
      <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2.5 shrink-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="text-sm font-bold tracking-tight">
            {lang === 'ms' ? 'Rekod & Lencana Subuh' : 'Subuh Records & Badges'}
          </h2>
          {currentBadge ? (
            <button
              onClick={onOpenSettings}
              className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${badgeSurfaceClass(currentBadge, isLight)} ${badgeTextClass(currentBadge, isLight)}`}
            >
              Lv.{currentBadge.level} {lang === 'ms' ? currentBadge.nameMs : currentBadge.nameEn}
            </button>
          ) : nextBadge ? (
            <button
              onClick={onOpenSettings}
              className={`px-2 py-0.5 rounded-full border text-[11px] font-medium ${
                isLight ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-[#090C0B] border-white/10 text-zinc-400'
              }`}
            >
              {currentStreak}/{nextBadge.minDays}{' '}
              {lang === 'ms' ? nextBadge.nameMs : nextBadge.nameEn}
            </button>
          ) : null}

          {currentStreak < challengeTarget && (
            <div
              title={lang === 'ms' ? 'Cabaran 40 Hari Subuh' : '40-Day Subuh Challenge'}
              className={`hidden sm:inline-flex items-center gap-2 px-2 py-0.5 rounded-full border ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#090C0B] border-white/10'
              }`}
            >
              <div
                className={`w-16 h-1.5 rounded-full overflow-hidden ${
                  isLight ? 'bg-slate-200' : 'bg-white/10'
                }`}
              >
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                  style={{ width: `${challengePct}%` }}
                />
              </div>
              <span className="text-[11px] font-bold tabular-nums opacity-75">{challengeCount}/40</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <div
            title={lang === 'ms' ? 'Streak semasa' : 'Current streak'}
            className={`px-2.5 py-1 rounded-lg border text-xs flex items-center gap-1.5 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#090C0B] border-white/10'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-emerald-500" />
            <span className="font-bold tabular-nums">{currentStreak}</span>
          </div>
          <div
            title={lang === 'ms' ? 'Streak terbaik' : 'Best streak'}
            className={`px-2.5 py-1 rounded-lg border text-xs flex items-center gap-1.5 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#090C0B] border-white/10'
            }`}
          >
            <Award className="w-3.5 h-3.5 text-emerald-500" />
            <span className="font-bold tabular-nums">{summary?.longest_streak ?? 0}</span>
          </div>
          <div
            title={lang === 'ms' ? 'Jumlah disahkan' : 'Total verified'}
            className={`px-2.5 py-1 rounded-lg border text-xs flex items-center gap-1.5 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#090C0B] border-white/10'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            <span className="font-bold tabular-nums">{summary?.total_verified ?? 0}</span>
          </div>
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
