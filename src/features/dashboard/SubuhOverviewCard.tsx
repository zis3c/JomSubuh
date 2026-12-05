import { Camera, ExternalLink, Lock, MapPin } from 'lucide-react';
import type { SubuhWindowInfo } from '@/services/jakimApi';
import type { NearbyMosque } from '@/services/mosqueFinder';
import { cardClass } from '@/styles/theme';

const STRICT_ATTENDANCE_RADIUS_M = 150;

interface SubuhOverviewCardProps {
  zone: string;
  subuhWindow: SubuhWindowInfo | null;
  loadingJakim: boolean;
  liveSubuh: { status: SubuhWindowInfo['status']; countdownText: string } | null;
  liveNowSec?: number;
  nearestMosque: NearbyMosque | null;
  locating: boolean;
  lang: 'ms' | 'en';
  isLight: boolean;
  onCheckIn: () => void;
}

export default function SubuhOverviewCard({
  zone,
  subuhWindow,
  loadingJakim,
  liveSubuh,
  liveNowSec,
  nearestMosque,
  locating,
  lang,
  isLight,
  onCheckIn,
}: SubuhOverviewCardProps) {
  const isWithinStrictRadius =
    nearestMosque !== null && nearestMosque.distanceMeters <= STRICT_ATTENDANCE_RADIUS_M;
  const isInsideSubuhWindow = (liveSubuh?.status ?? subuhWindow?.status) === 'in_window';
  const canCheckIn = isWithinStrictRadius && isInsideSubuhWindow;

  const remainingWindowSec =
    isInsideSubuhWindow && subuhWindow && liveNowSec !== undefined
      ? Math.max(0, subuhWindow.checkInCloseTimestamp - liveNowSec)
      : null;
  const remainingMmSs =
    remainingWindowSec !== null
      ? `${String(Math.floor(remainingWindowSec / 60)).padStart(2, '0')}:${String(
          remainingWindowSec % 60
        ).padStart(2, '0')}`
      : null;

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
        <div className="flex items-center gap-2 text-xs font-medium">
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
        <div className="flex items-baseline gap-3">
          <span className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums">
            {loadingJakim ? '--:--' : subuhWindow?.subuhTime}
          </span>
          <span className={`text-xs tabular-nums ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
            Syuruk {loadingJakim ? '--:--' : subuhWindow?.syurukTime}
          </span>
        </div>
        <p className="text-xs font-semibold text-emerald-500 tabular-nums">
          {loadingJakim ? '...' : liveSubuh?.countdownText ?? subuhWindow?.countdownText}
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5 sm:gap-2">
        {nearestMosque ? (
          <a
            href={nearestMosque.googleMapsUrl}
            target="_blank"
            rel="noreferrer"
            title={lang === 'ms' ? 'Buka arah di Google Maps' : 'Open directions in Google Maps'}
            className={`h-9 rounded-lg border px-3 flex items-center justify-between sm:justify-start gap-2 transition-colors ${
              isLight
                ? 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                : 'bg-[#090C0B] border-white/10 hover:border-white/20'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <MapPin
                className={`w-3.5 h-3.5 shrink-0 ${
                  isWithinStrictRadius ? 'text-emerald-500' : 'text-zinc-400'
                }`}
              />
              <span className="text-xs font-semibold truncate max-w-[190px]">
                {nearestMosque.name}
              </span>
            </span>
            <ExternalLink
              className={`w-3 h-3 shrink-0 ${isLight ? 'text-slate-400' : 'text-zinc-500'}`}
            />
          </a>
        ) : (
          <div
            className={`h-9 rounded-lg border px-3 flex items-center gap-2 ${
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

        <button
          onClick={() => {
            if (canCheckIn) onCheckIn();
          }}
          disabled={!canCheckIn}
          className={`h-9 box-border border px-4 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-2 transition-all shrink-0 ${
            canCheckIn
              ? 'border-transparent bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-sm cursor-pointer'
              : isLight
              ? 'bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed opacity-80'
              : 'bg-white/[0.04] text-zinc-400 border-white/10 cursor-not-allowed opacity-80'
          }`}
        >
          {canCheckIn ? (
            <Camera className="w-3.5 h-3.5" />
          ) : (
            <Lock className="w-3.5 h-3.5 text-amber-400" />
          )}
          <span>
            {canCheckIn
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
          {canCheckIn && remainingMmSs && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-950/15 text-[11px] font-extrabold tabular-nums">
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-950 animate-pulse" />
              {remainingMmSs}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
