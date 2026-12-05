import { cardClass, mutedTextClass } from '@/styles/theme';
import { LANDING_CONTENT } from './landingContent';

interface WhyStrictSectionProps {
  lang: 'ms' | 'en';
  isLight: boolean;
}

export default function WhyStrictSection({ lang, isLight }: WhyStrictSectionProps) {
  const copy = LANDING_CONTENT[lang];
  const mutedText = mutedTextClass(isLight);

  return (
    <section
      id="why-strict"
      className={`min-h-[calc(100svh-3.5rem)] flex flex-col justify-center py-14 px-4 sm:px-6 border-b ${
        isLight ? 'border-slate-200' : 'border-white/10'
      }`}
    >
      <div className="max-w-4xl mx-auto w-full space-y-8">
        <div className="space-y-2 max-w-2xl">
          <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-500">
            {copy.whyTag}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{copy.whyTitle}</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <p className={`text-sm leading-relaxed ${mutedText}`}>{copy.whyBody1}</p>
          <p className={`text-sm leading-relaxed ${mutedText}`}>{copy.whyBody2}</p>
        </div>

        <blockquote
          className={`rounded-2xl border-l-4 border-l-emerald-500 border p-5 sm:p-6 transition-all duration-200 hover:border-emerald-500/40 ${cardClass(isLight)}`}
        >
          <p className="text-sm sm:text-base font-semibold leading-relaxed">{copy.whyQuote}</p>
        </blockquote>
      </div>
    </section>
  );
}
