import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Clock, Download, MapPin } from 'lucide-react';
import type { AttendanceRecordItem } from '@/services/apiClient';
import type { StreakBadgeTier } from '@/features/dashboard/streakBadges';
import { exportMonthlySubuhCard } from '@/features/dashboard/exportMonthlyCard';
import { statusLabel } from '@/features/attendance/attendanceLabels';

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

const HOVER_OPEN_DELAY_MS = 850;
const TOUCH_LONG_PRESS_MS = 500;
const HOVER_CLOSE_DELAY_MS = 120;

interface HoveredCellState {
  ymd: string;
  rect: DOMRect;
  source: 'mouse' | 'touch';
}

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
  const [hoveredCell, setHoveredCell] = useState<HoveredCellState | null>(null);
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);
  const touchStartPosRef = useRef<{ x: number; y: number } | null>(null);

  const clearHoverTimers = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => () => clearHoverTimers(), []);

  useEffect(() => {
    if (hoveredCell?.source !== 'touch') return;
    const dismissOnOutside = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        setHoveredCell(null);
      }
    };
    document.addEventListener('pointerdown', dismissOnOutside, { passive: true });
    return () => document.removeEventListener('pointerdown', dismissOnOutside);
  }, [hoveredCell]);

  const scheduleHoverOpen = (ymd: string, el: HTMLElement) => {
    clearHoverTimers();
    const rect = el.getBoundingClientRect();
    openTimerRef.current = window.setTimeout(() => {
      setHoveredCell({ ymd, rect, source: 'mouse' });
      openTimerRef.current = null;
    }, HOVER_OPEN_DELAY_MS);
  };

  const scheduleTouchLongPress = (ymd: string, el: HTMLElement, x: number, y: number) => {
    clearHoverTimers();
    longPressTriggeredRef.current = false;
    touchStartPosRef.current = { x, y };
    const rect = el.getBoundingClientRect();
    openTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      setHoveredCell({ ymd, rect, source: 'touch' });
      openTimerRef.current = null;
    }, TOUCH_LONG_PRESS_MS);
  };

  const scheduleHoverClose = () => {
    clearHoverTimers();
    closeTimerRef.current = window.setTimeout(() => {
      setHoveredCell(null);
      closeTimerRef.current = null;
    }, HOVER_CLOSE_DELAY_MS);
  };

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
  const startWeekday = firstDayOfMonth.getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

  const statusByDate = new Map<string, string>();
  const recordByDate = new Map<string, AttendanceRecordItem>();
  for (const item of history) {
    const key = toLocalYmd(new Date(item.server_received_at));
    if (item.status === 'verified') {
      statusByDate.set(key, 'verified');
      recordByDate.set(key, item);
    } else if (!statusByDate.has(key)) {
      statusByDate.set(key, item.status);
      recordByDate.set(key, item);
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
    clearHoverTimers();
    setHoveredCell(null);
    setSelectedYmd(null);
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    clearHoverTimers();
    setHoveredCell(null);
    setSelectedYmd(null);
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    clearHoverTimers();
    setHoveredCell(null);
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
        {weekdays.map((wd) => (
          <div
            key={wd.full}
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
              onClick={() => {
                if (longPressTriggeredRef.current) {
                  longPressTriggeredRef.current = false;
                  return;
                }
                clearHoverTimers();
                setHoveredCell(null);
                setSelectedYmd(cell.ymd);
              }}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') {
                  scheduleHoverOpen(cell.ymd, e.currentTarget);
                }
              }}
              onPointerLeave={(e) => {
                if (e.pointerType === 'mouse') {
                  scheduleHoverClose();
                }
              }}
              onPointerDown={(e) => {
                if (e.pointerType !== 'mouse') {
                  scheduleTouchLongPress(cell.ymd, e.currentTarget, e.clientX, e.clientY);
                }
              }}
              onPointerMove={(e) => {
                if (e.pointerType !== 'mouse' && touchStartPosRef.current && openTimerRef.current !== null) {
                  const dx = Math.abs(e.clientX - touchStartPosRef.current.x);
                  const dy = Math.abs(e.clientY - touchStartPosRef.current.y);
                  if (dx > 8 || dy > 8) {
                    clearHoverTimers();
                    touchStartPosRef.current = null;
                  }
                }
              }}
              onPointerUp={(e) => {
                if (e.pointerType !== 'mouse') {
                  if (!longPressTriggeredRef.current) clearHoverTimers();
                  touchStartPosRef.current = null;
                }
              }}
              onPointerCancel={() => {
                clearHoverTimers();
                touchStartPosRef.current = null;
              }}
              onContextMenu={(e) => {
                if (longPressTriggeredRef.current) e.preventDefault();
              }}
              aria-pressed={isSelected}
              className={`min-h-[28px] sm:min-h-[38px] h-full rounded-lg flex items-center justify-center text-xs tabular-nums select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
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

      {hoveredCell &&
        typeof document !== 'undefined' &&
        createPortal(
          (() => {
            const record = recordByDate.get(hoveredCell.ymd);
            const [y, m, d] = hoveredCell.ymd.split('-').map(Number);
            const cellDate = new Date(y, m - 1, d);
            const dateLabel = cellDate.toLocaleDateString(
              lang === 'ms' ? 'ms-MY' : 'en-US',
              { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }
            );
            const isFuture = hoveredCell.ymd > todayYmd;
            const isCellToday = hoveredCell.ymd === todayYmd;
            const cardWidth = 224;
            const centerX = hoveredCell.rect.left + hoveredCell.rect.width / 2;
            const clampedLeft = Math.max(
              12,
              Math.min(centerX - cardWidth / 2, window.innerWidth - cardWidth - 12)
            );
            const placeBelow = hoveredCell.rect.top < 140;
            const topPos = placeBelow ? hoveredCell.rect.bottom + 8 : hoveredCell.rect.top - 8;
            const statusText = record
              ? statusLabel(record.status, lang)
              : isFuture
              ? lang === 'ms'
                ? 'Akan datang'
                : 'Upcoming'
              : isCellToday
              ? lang === 'ms'
                ? 'Hari ini'
                : 'Today'
              : lang === 'ms'
              ? 'Tiada rekod'
              : 'No record';
            const badgeClass =
              record?.status === 'verified'
                ? isLight
                  ? 'bg-emerald-50/80 text-emerald-700 border-emerald-300/60'
                  : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : record?.status === 'pending_review'
                ? isLight
                  ? 'bg-amber-50/80 text-amber-700 border-amber-300/60'
                  : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                : isLight
                ? 'bg-slate-900/[0.05] text-slate-600 border-slate-900/10'
                : 'bg-white/[0.06] text-zinc-300 border-white/15';

            return (
              <div
                role="tooltip"
                style={{
                  position: 'fixed',
                  left: clampedLeft,
                  top: topPos,
                  width: cardWidth,
                  transform: placeBelow ? 'none' : 'translateY(-100%)',
                  backdropFilter: 'blur(2.5px)',
                  WebkitBackdropFilter: 'blur(2.5px)',
                }}
                className={`z-[90] pointer-events-none overflow-hidden rounded-xl border p-2.5 space-y-1.5 animate-fade-in ${
                  isLight
                    ? 'bg-white/65 border-slate-900/15 shadow-[0_24px_50px_rgba(15,23,42,0.16),0_4px_12px_rgba(15,23,42,0.08),inset_0_1px_1px_rgba(255,255,255,0.65)] text-slate-900'
                    : 'bg-black/[0.38] border-white/20 shadow-[0_24px_50px_rgba(0,0,0,0.45),0_4px_12px_rgba(0,0,0,0.25),inset_0_1px_1px_rgba(255,255,255,0.2)] text-zinc-100'
                }`}
              >
                <div
                  className={`absolute top-0 left-0 right-0 h-7 bg-gradient-to-b pointer-events-none rounded-t-xl ${
                    isLight ? 'from-white/45' : 'from-white/10'
                  } to-transparent`}
                />
                <div className="relative flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold leading-tight truncate">
                    {dateLabel}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full border text-[9px] font-semibold leading-none shrink-0 ${badgeClass}`}
                  >
                    {statusText}
                  </span>
                </div>
                {record ? (
                  <div className="relative space-y-1 text-[10px] leading-snug opacity-85">
                    <div className="flex items-start gap-1.5">
                      <MapPin className="w-3 h-3 text-emerald-500 shrink-0 mt-0.5" />
                      <span className="line-clamp-2 font-medium">{record.mosque_name}</span>
                    </div>
                    <div className="flex items-center gap-1.5 tabular-nums opacity-75">
                      <Clock className="w-3 h-3 shrink-0" />
                      <span>
                        {new Date(record.server_received_at).toLocaleTimeString(
                          lang === 'ms' ? 'ms-MY' : 'en-US',
                          { hour: '2-digit', minute: '2-digit', hour12: true }
                        )}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="relative text-[10px] leading-snug opacity-65">
                    {isFuture
                      ? lang === 'ms'
                        ? 'Belum memasuki tarikh ini.'
                        : 'This date has not arrived yet.'
                      : lang === 'ms'
                      ? 'Tiada rekod Subuh pada tarikh ini.'
                      : 'No Subuh attendance recorded on this day.'}
                  </p>
                )}
              </div>
            );
          })(),
          document.body
        )}
    </div>
  );
}
