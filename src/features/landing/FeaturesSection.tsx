import { Camera, Clock, Flame, MapPin } from 'lucide-react';
import { cardClass, mutedTextClass } from '@/styles/theme';
import { LANDING_CONTENT } from './landingContent';

interface FeaturesSectionProps {
  lang: 'ms' | 'en';
  isLight: boolean;
}

const FEATURE_ICONS = {
  clock: Clock,
  map: MapPin,
  camera: Camera,
  flame: Flame,
} as const;

export default function FeaturesSection({ lang, isLight }: FeaturesSectionProps) {
  const copy = LANDING_CONTENT[lang];
  const mutedText = mutedTextClass(isLight);

  return (
    <section
      id="features"
      className={`min-h-[calc(100svh-3.5rem)] flex flex-col justify-center py-14 px-4 sm:px-6 border-b ${
        isLight ? 'border-slate-200' : 'border-white/10'
      }`}
    >
      <div className="max-w-5xl mx-auto w-full space-y-8">
        <div className="max-w-xl space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-500">
            {copy.sec2Tag}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{copy.sec2Title}</h2>
          <p className={`text-xs sm:text-sm leading-relaxed ${mutedText}`}>{copy.sec2Desc}</p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {copy.features.map((feat) => {
            const Icon = FEATURE_ICONS[feat.icon];
            return (
              <div
                key={feat.title}
                className={`${feat.span} rounded-2xl border p-5 space-y-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-500/40 ${cardClass(isLight)}`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center text-emerald-500 shrink-0 ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#090C0B] border-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm sm:text-base font-bold tracking-tight">{feat.title}</h3>
                </div>
                <p className={`text-xs leading-relaxed ${mutedText}`}>{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
