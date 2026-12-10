import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import {
  computeLiveSubuhCountdown,
  detectJakimZoneByCoords,
  fetchJakimSubuhWindow,
  type SubuhWindowInfo,
} from '@/services/jakimApi';
import { cardClass, mutedTextClass } from '@/styles/theme';
import { LANDING_CONTENT } from './landingContent';
import { scrollToSection } from './scroll';

interface HeroSectionProps {
  lang: 'ms' | 'en';
  isLight: boolean;
}

export default function HeroSection({ lang, isLight }: HeroSectionProps) {
  const [zone, setZone] = useState(() => {
    try {
      return localStorage.getItem('jomsubuh_last_zone') || 'WLY01';
    } catch {
      return 'WLY01';
    }
  });
  const [subuhInfo, setSubuhInfo] = useState<SubuhWindowInfo | null>(null);
  const [liveNowSec, setLiveNowSec] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    const id = window.setInterval(() => setLiveNowSec(Math.floor(Date.now() / 1000)), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const detected = await detectJakimZoneByCoords(
            pos.coords.latitude,
            pos.coords.longitude
          );
          if (detected) {
            setZone(detected);
            try {
              localStorage.setItem('jomsubuh_last_zone', detected);
            } catch {
              // Ignore
            }
          }
        },
        () => {
          // Keep fallback zone silently
        },
        { enableHighAccuracy: false, timeout: 5000, maximumAge: 120000 }
      );
    }
  }, []);

  useEffect(() => {
    fetchJakimSubuhWindow(zone).then(setSubuhInfo);
  }, [zone]);

  const copy = LANDING_CONTENT[lang];
  const liveSubuh = subuhInfo ? computeLiveSubuhCountdown(subuhInfo, liveNowSec, lang) : null;
  const mutedText = mutedTextClass(isLight);

  return (
    <section
      id="hero"
      className={`relative min-h-[calc(100svh-3.5rem)] flex flex-col justify-center items-center px-4 sm:px-6 py-12 border-b overflow-hidden ${
        isLight ? 'border-slate-200' : 'border-white/10'
      }`}
    >
      <div className="absolute inset-0 pointer-events-none overflow-hidden flex items-center justify-center">
        <div
          className={`w-[720px] h-[720px] rounded-full blur-[120px] opacity-25 transform-gpu ${
            isLight
              ? 'bg-[radial-gradient(circle,_rgba(16,185,129,0.45)_0%,_transparent_70%)]'
              : 'bg-[radial-gradient(circle,_rgba(16,185,129,0.28)_0%,_transparent_70%)]'
          }`}
        />
        <svg
          aria-hidden="true"
          className={`absolute inset-0 w-full h-full [mask-image:radial-gradient(circle_at_center,#000_25%,transparent_78%)] ${
            isLight ? 'opacity-[0.09] text-emerald-700' : 'opacity-[0.11] text-emerald-400'
          }`}
        >
          <defs>
            <pattern id="islamic-geo" width="88" height="88" patternUnits="userSpaceOnUse">
              <rect
                x="20"
                y="20"
                width="48"
                height="48"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
              />
              <rect
                x="20"
                y="20"
                width="48"
                height="48"
                transform="rotate(45 44 44)"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
              />
              <circle cx="44" cy="44" r="11" fill="none" stroke="currentColor" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#islamic-geo)" />
        </svg>
      </div>

      <div className="relative z-10 max-w-3xl w-full text-center space-y-6 -mt-8 sm:-mt-12">
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.15] text-balance">
          {copy.heroTitle1}
          <span className="text-emerald-500">{copy.heroTitle2}</span>
        </h1>

        <p className={`text-sm sm:text-base leading-relaxed max-w-lg mx-auto text-balance ${mutedText}`}>
          {copy.heroSub}
        </p>

        <div className="pt-2 flex justify-center">
          <div
            className={`inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-4 py-2 rounded-full border text-xs ${cardClass(isLight)}`}
          >
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-500">
              <Clock className="w-3.5 h-3.5" />
              Subuh ({subuhInfo?.zone ?? zone})
            </span>
            <span className="font-bold text-sm tabular-nums leading-none">
              {subuhInfo?.subuhTime ?? '05:52 am'}
            </span>
            <span className="opacity-30" aria-hidden="true">·</span>
            <span className={`tabular-nums ${mutedText}`}>
              Syuruk {subuhInfo?.syurukTime ?? '07:08 am'}
            </span>
            {liveSubuh && (
              <>
                <span className="hidden sm:inline opacity-30" aria-hidden="true">·</span>
                <span className="hidden sm:inline text-[11px] font-semibold text-emerald-500 tabular-nums">
                  {liveSubuh.status === 'after_syuruk'
                    ? lang === 'ms'
                      ? 'Tamat tempoh'
                      : 'Closed'
                    : liveSubuh.status === 'in_window'
                    ? liveSubuh.countdownText
                    : liveSubuh.countdownText.replace(/\s+(ke Subuh|until Subuh)$/, '')}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      <a
        href="#features"
        onClick={(e) => {
          e.preventDefault();
          scrollToSection('features');
        }}
        aria-label={copy.scrollLabel}
        className="absolute bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 z-10 group"
      >
        <span className={`text-[11px] font-medium tracking-wide ${mutedText}`}>
          {copy.scrollLabel}
        </span>
        <div
          className={`w-5 h-8 rounded-full border-2 flex justify-center p-1 ${
            isLight ? 'border-slate-300' : 'border-white/20'
          }`}
        >
          <div className="w-1 h-2 bg-emerald-500 rounded-full animate-scroll-wheel" />
        </div>
      </a>
    </section>
  );
}
