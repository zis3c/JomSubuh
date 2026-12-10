import { Camera, Lock, MapPin } from 'lucide-react';
import type { SubuhWindowInfo } from '@/services/jakimApi';
import type { NearbyMosque } from '@/services/mosqueFinder';
import { cardClass } from '@/styles/theme';

const STRICT_ATTENDANCE_RADIUS_M = 150;

interface SubuhOverviewCardProps {
  zone: string;
  subuhWindow: SubuhWindowInfo | null;
  loadingJakim: boolean;
  liveSubuh: { status: SubuhWindowInfo['status']; countdownText: string } | null;
  nearestMosque: NearbyMosque | null;
  locating: boolean;
  hasRecordedToday: boolean;
  lang: 'ms' | 'en';
  isLight: boolean;
  onCheckIn: () => void;
}

export default function SubuhOverviewCard({
  zone,
  subuhWindow,
  loadingJakim,
  liveSubuh,
  nearestMosque,
  locating,
  hasRecordedToday,
  lang,
  isLight,
  onCheckIn,
}: SubuhOverviewCardProps) {
  const isWithinStrictRadius =
    nearestMosque !== null && nearestMosque.distanceMeters <= STRICT_ATTENDANCE_RADIUS_M;
  const isInsideSubuhWindow = (liveSubuh?.status ?? subuhWindow?.status) === 'in_window';
  const canCheckIn = !hasRecordedToday && isWithinStrictRadius && isInsideSubuhWindow;

  const todayGlobalDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
  });

  return (
    <div
      className={`rounded-2xl border p-3 sm:p-5 shrink-0 flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-4 ${cardClass(isLight)}`}
    >
      <div className="space-y-0.5 sm:space-y-1">
        <div className="flex items-center gap-1.5 text-xs font-medium">
          <span className={isLight ? 'text-slate-500' : 'text-zinc-400'}>Subuh</span>
          <span
            className={`px-1.5 py-0.5 rounded text-[11px] font-semibold ${
              isLight ? 'bg-slate-100 text-slate-600' : 'bg-white/[0.06] text-zinc-300'
            }`}
          >
            {zone}
          </span>
          <span className={isLight ? 'text-slate-400' : 'text-zinc-500'}>{todayGlobalDate}</span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-[clamp(1.375rem,4vw,1.875rem)] font-extrabold tracking-tight tabular-nums">
            {loadingJakim ? '--:--' : subuhWindow?.subuhTime}
          </span>
          <span className={`text-xs tabular-nums ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
            Syuruk {loadingJakim ? '--:--' : subuhWindow?.syurukTime}
          </span>
        </div>
        <p
          className={`text-xs font-semibold tabular-nums ${
            isLight ? 'text-emerald-700' : 'text-emerald-400'
          }`}
        >
          {loadingJakim ? '...' : liveSubuh?.countdownText ?? subuhWindow?.countdownText}
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5 sm:gap-2">
        {nearestMosque ? (
          <div
            title={nearestMosque.name}
            className={`h-9 box-border rounded-lg border px-3 flex items-center gap-1.5 leading-none sm:max-w-[210px] ${
              isLight
                ? 'bg-slate-50 border-slate-200'
                : 'bg-[#090C0B] border-white/10'
            }`}
          >
            <MapPin
              className={`w-3.5 h-3.5 shrink-0 ${
                isWithinStrictRadius ? 'text-emerald-500' : 'text-zinc-400'
              }`}
            />
            <span className="text-xs font-semibold truncate">
              {nearestMosque.name}
            </span>
          </div>
        ) : (
          <div
            className={`h-9 box-border rounded-lg border px-3 flex items-center gap-2 leading-none ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#090C0B] border-white/10'
            }`}
          >
            <MapPin className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
            <span className="text-xs font-semibold truncate max-w-[190px]">
              {locating
                ? lang === 'ms'
                  ? 'Mengesan masjid...'
                  : 'Locating mosque...'
                : lang === 'ms'
                ? 'Masjid belum dikesan'
                : 'No mosque detected'}
            </span>
          </div>
        )}

        <button type="button"
          onClick={() => {
            if (canCheckIn) onCheckIn();
          }}
          disabled={!canCheckIn}
          className={`h-9 box-border border px-4 rounded-lg text-xs font-bold leading-none flex items-center justify-center gap-2 transition-all shrink-0 ${
            canCheckIn
              ? 'border-emerald-500 bg-emerald-500 hover:bg-emerald-400 hover:border-emerald-400 text-zinc-950 shadow-sm cursor-pointer'
              : isLight
              ? 'bg-slate-100 text-slate-500 border-slate-200 opacity-80 cursor-not-allowed'
              : 'bg-white/[0.04] text-zinc-400 border-white/10 opacity-80 cursor-not-allowed'
          }`}
        >
          {canCheckIn ? (
            <Camera className="w-3.5 h-3.5" />
          ) : (
            <Lock className={`w-3.5 h-3.5 ${isLight ? 'text-amber-600' : 'text-amber-400'}`} />
          )}
          <span>
            {hasRecordedToday
              ? lang === 'ms'
                ? 'Sudah Direkod'
                : 'Recorded Today'
              : canCheckIn
              ? lang === 'ms'
                ? 'Rekod Subuh'
                : 'Record Subuh'
              : !isInsideSubuhWindow
              ? lang === 'ms'
                ? 'Di Luar Waktu Subuh'
                : 'Outside Subuh Window'
              : lang === 'ms'
              ? `Radius ${STRICT_ATTENDANCE_RADIUS_M}m`
              : `${STRICT_ATTENDANCE_RADIUS_M}m Limit`}
          </span>
        </button>
      </div>
    </div>
  );
}
