import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { mutedTextClass } from '@/styles/theme';
import { LANDING_CONTENT } from './landingContent';

interface RulesSectionProps {
  lang: 'ms' | 'en';
  isLight: boolean;
}

export default function RulesSection({ lang, isLight }: RulesSectionProps) {
  const [activeRule, setActiveRule] = useState(0);
  const copy = LANDING_CONTENT[lang];
  const mutedText = mutedTextClass(isLight);

  return (
    <section
      id="rules"
      className={`min-h-[calc(100svh-3.5rem)] flex flex-col justify-center py-12 px-4 sm:px-6 border-b ${
        isLight ? 'border-slate-200' : 'border-white/10'
      }`}
    >
      <div className="max-w-5xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div className="lg:col-span-5 space-y-4">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-emerald-500">
            <ShieldCheck className="w-3.5 h-3.5" />
            {copy.rulesTag}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
            {copy.rulesTitle}
          </h2>
          <p className={`text-xs sm:text-sm leading-relaxed ${mutedText}`}>{copy.rulesDesc}</p>
          <div className="pt-2 flex flex-wrap gap-2">
            {[
              lang === 'ms' ? 'Waktu Subuh JAKIM' : 'JAKIM Subuh Window',
              lang === 'ms' ? 'Radius 150m' : '150m Radius',
              lang === 'ms' ? 'Kamera Langsung' : 'Live Camera',
            ].map((label) => (
              <span
                key={label}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                  isLight
                    ? 'bg-slate-50 border-slate-200 text-slate-600'
                    : 'bg-white/[0.04] border-white/10 text-zinc-300'
                }`}
              >
                {label}
              </span>
            ))}
          </div>
        </div>

        <div
          className={`lg:col-span-7 divide-y ${
            isLight ? 'divide-slate-200 border-y border-slate-200' : 'divide-white/10 border-y border-white/10'
          }`}
        >
          {copy.rules.map((rule, index) => {
            const isActive = activeRule === index;
            return (
              <button
                key={rule.title}
                type="button"
                onClick={() => setActiveRule(index)}
                onMouseEnter={() => setActiveRule(index)}
                className={`w-full text-left py-3.5 sm:py-4 px-3 -mx-3 rounded-xl flex items-start gap-4 sm:gap-5 transition-all ${
                  isActive
                    ? isLight
                      ? 'bg-emerald-50/70'
                      : 'bg-emerald-500/[0.06]'
                    : isLight
                    ? 'hover:bg-slate-50/70'
                    : 'hover:bg-white/[0.02]'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-lg text-xs font-extrabold tabular-nums shrink-0 flex items-center justify-center transition-colors ${
                    isActive
                      ? 'bg-emerald-500 text-zinc-950'
                      : 'bg-emerald-500/10 text-emerald-500'
                  }`}
                >
                  0{index + 1}
                </span>
                <div className="space-y-0.5">
                  <h3 className="text-sm font-bold tracking-tight">{rule.title}</h3>
                  <p className={`text-xs leading-relaxed ${mutedText}`}>{rule.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
