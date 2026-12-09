import { useState } from 'react';
import { ChevronLeft, ChevronRight, Download } from 'lucide-react';
import type { AttendanceRecordItem } from '@/services/apiClient';
import type { StreakBadgeTier } from '@/features/dashboard/streakBadges';
import { exportMonthlySubuhCard } from '@/features/dashboard/exportMonthlyCard';

interface MonthlySubuhCalendarProps {
  history: AttendanceRecordItem[];
  lang: 'ms' | 'en';
  isLight: boolean;
  currentStreak?: number;
  badge?: StreakBadgeTier | null;
  displayName?: string;
}

const WEEKDAYS_MS = [
  { short: 'A', full: 'Ahad' },
  { short: 'I', full: 'Isnin' },
  { short: 'S', full: 'Selasa' },
  { short: 'R', full: 'Rabu' },
  { short: 'K', full: 'Khamis' },
  { short: 'J', full: 'Jumaat' },
  { short: 'S', full: 'Sabtu' },
];
const WEEKDAYS_EN = [
  { short: 'S', full: 'Sunday' },
  { short: 'M', full: 'Monday' },
  { short: 'T', full: 'Tuesday' },
  { short: 'W', full: 'Wednesday' },
  { short: 'T', full: 'Thursday' },
  { short: 'F', full: 'Friday' },
  { short: 'S', full: 'Saturday' },
];

function toLocalYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function MonthlySubuhCalendar({
  history,
  lang,
  isLight,
  currentStreak = 0,
  badge = null,
  displayName = 'JomSubuh',
}: MonthlySubuhCalendarProps) {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const todayYmd = toLocalYmd(today);
  const [selectedYmd, setSelectedYmd] = useState<string | null>(todayYmd);

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
  const startWeekday = firstDayOfMonth.getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

  const statusByDate = new Map<string, string>();
  for (const item of history) {
    const key = toLocalYmd(new Date(item.server_received_at));
    if (item.status === 'verified') {
      statusByDate.set(key, 'verified');
    } else if (!statusByDate.has(key)) {
      statusByDate.set(key, item.status);
    }
  }

  const cells: { day: number; ymd: string; inMonth: boolean }[] = [];

  for (let i = startWeekday - 1; i >= 0; i--) {
    const d = daysInPrevMonth - i;
    const prevDate = new Date(viewYear, viewMonth - 1, d);
    cells.push({ day: d, ymd: toLocalYmd(prevDate), inMonth: false });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const curDate = new Date(viewYear, viewMonth, d);
    cells.push({ day: d, ymd: toLocalYmd(curDate), inMonth: true });
  }

  // Always render 6 rows (42 cells) so height stays rock-solid across months
  const remaining = 42 - cells.length;
  for (let d = 1; d <= remaining; d++) {
    const nextDate = new Date(viewYear, viewMonth + 1, d);
    cells.push({ day: d, ymd: toLocalYmd(nextDate), inMonth: false });
  }

  const goPrevMonth = () => {
    setSelectedYmd(null);
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    setSelectedYmd(null);
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setSelectedYmd(todayYmd);
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
  };

  const isCurrentMonth =
    viewYear === today.getFullYear() && viewMonth === today.getMonth();

  const monthTitle = firstDayOfMonth.toLocaleDateString(
    lang === 'ms' ? 'ms-MY' : 'en-US',
    { month: 'long', year: 'numeric' }
  );
  const weekdays = lang === 'ms' ? WEEKDAYS_MS : WEEKDAYS_EN;

  const navBtnClass = isLight
    ? 'border-slate-200 hover:bg-slate-100 text-slate-600'
    : 'border-white/10 hover:bg-white/[0.06] text-zinc-300';

  return (
    <div className="h-full min-h-0 flex flex-col gap-1.5 sm:gap-3">
      {/* Month & Year Navigation */}
      <div className="flex items-center justify-between gap-2 shrink-0">
        <span className="text-sm font-bold capitalize tracking-tight">{monthTitle}</span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
              const verifiedDays: number[] = [];
              for (let d = 1; d <= daysInMonth; d++) {
                const key = `${monthPrefix}${String(d).padStart(2, '0')}`;
                if (statusByDate.get(key) === 'verified') verifiedDays.push(d);
              }
              void exportMonthlySubuhCard({
                year: viewYear,
                monthIndex: viewMonth,
                monthLabel: monthTitle,
                verifiedDays,
                currentStreak,
                badge,
                displayName,
                lang,
              });
            }}
            title={
              lang === 'ms'
                ? 'Muat turun kad ringkasan bulanan'
                : 'Download monthly summary card'
            }
            aria-label="Download monthly summary"
            className={`h-7 w-7 rounded-lg border inline-flex items-center justify-center transition-colors ${navBtnClass}`}
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          {!isCurrentMonth && (
            <button
              type="button"
              onClick={goToday}
              className={`h-7 px-2 rounded-lg border text-[11px] font-semibold transition-colors ${navBtnClass}`}
            >
              {lang === 'ms' ? 'Hari Ini' : 'Today'}
            </button>
          )}
          <button
            type="button"
            onClick={goPrevMonth}
            aria-label="Previous month"
            className={`h-7 w-7 rounded-lg border inline-flex items-center justify-center transition-colors ${navBtnClass}`}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={goNextMonth}
            aria-label="Next month"
            className={`h-7 w-7 rounded-lg border inline-flex items-center justify-center transition-colors ${navBtnClass}`}
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Weekday Headers */}
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center shrink-0">
        {weekdays.map((wd, idx) => (
          <div
            key={`${wd.short}-${idx}`}
            className={`text-[11px] font-bold ${
              isLight ? 'text-slate-400' : 'text-zinc-500'
            }`}
          >
            <span className="md:hidden">{wd.short}</span>
            <span className="hidden md:inline">{wd.full}</span>
          </div>
        ))}
      </div>

      {/* Full-Height 6-Row Calendar Grid */}
      <div className="flex-1 min-h-0 grid grid-cols-7 grid-rows-6 gap-1 sm:gap-1.5">
        {cells.map((cell) => {
          const status = statusByDate.get(cell.ymd);
          const isToday = cell.ymd === todayYmd;
          const isSelected = cell.inMonth && cell.ymd === selectedYmd;
          const isVerified = status === 'verified';
          const isPending = status === 'pending_review';

          return (
            <button
              key={cell.ymd}
              type="button"
              onClick={() => setSelectedYmd(cell.ymd)}
              title={status ? `${cell.ymd}: ${status}` : cell.ymd}
              aria-pressed={isSelected}
              className={`min-h-[28px] sm:min-h-[38px] h-full rounded-lg flex items-center justify-center text-xs tabular-nums cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                isVerified
                  ? isSelected
                    ? `bg-emerald-500 text-zinc-950 font-bold ring-2 ${isLight ? 'ring-emerald-700' : 'ring-white'}`
                    : 'bg-emerald-500 text-zinc-950 font-bold'
                  : isSelected
                  ? isLight
                    ? 'bg-emerald-500/15 ring-2 ring-emerald-500 text-emerald-700 font-bold'
                    : 'bg-emerald-500/20 ring-2 ring-emerald-400 text-emerald-300 font-bold'
                  : isPending
                  ? isLight
                    ? 'bg-amber-100 text-amber-800 font-semibold'
                    : 'bg-amber-500/20 text-amber-400 font-semibold'
                  : isToday
                  ? isLight
                    ? 'ring-1 ring-emerald-500/60 bg-emerald-50/50 text-emerald-700 font-bold'
                    : 'ring-1 ring-emerald-500/60 bg-emerald-500/10 text-emerald-400 font-bold'
                  : cell.inMonth
                  ? isLight
                    ? 'bg-white border border-slate-200/70 text-slate-700 font-medium hover:bg-slate-50 hover:border-slate-300'
                    : 'bg-white/[0.02] border border-white/[0.05] text-zinc-200 font-medium hover:bg-white/[0.06]'
                  : isLight
                  ? 'text-slate-300 hover:bg-slate-50'
                  : 'text-zinc-600 hover:bg-white/[0.03]'
              }`}
            >
              {cell.day}
            </button>
          );
        })}
      </div>
    </div>
  );
}
