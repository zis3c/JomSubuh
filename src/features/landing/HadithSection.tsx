import { BookOpen, ExternalLink } from 'lucide-react';
import { cardClass, iconButtonClass, mutedTextClass } from '@/styles/theme';
import { LANDING_CONTENT } from './landingContent';

interface HadithSectionProps {
  lang: 'ms' | 'en';
  isLight: boolean;
}

export default function HadithSection({ lang, isLight }: HadithSectionProps) {
  const copy = LANDING_CONTENT[lang];
  const mutedText = mutedTextClass(isLight);
  const iconBtnClass = iconButtonClass(isLight);

  return (
    <section
      id="hadith"
      className={`min-h-[calc(100svh-3.5rem)] flex flex-col justify-center py-14 px-4 sm:px-6 border-b ${
        isLight ? 'border-slate-200' : 'border-white/10'
      }`}
    >
      <div className="max-w-5xl mx-auto w-full space-y-8">
        <div className="text-center max-w-xl mx-auto space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-500">
            {copy.hadithTag}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {copy.hadithTitle}
          </h2>
          <p className={`text-xs sm:text-sm leading-relaxed ${mutedText}`}>{copy.hadithDesc}</p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {copy.hadiths.map((h) => (
            <div
              key={h.source}
              className={`rounded-2xl border p-5 flex flex-col gap-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-500/40 ${cardClass(isLight)}`}
            >
              <div className="space-y-2.5 flex-1">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center text-emerald-500 shrink-0 ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#090C0B] border-white/10'
                    }`}
                  >
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold tracking-tight truncate">{h.title}</h3>
                </div>
                <p className={`text-xs leading-relaxed ${mutedText}`}>“{h.quote}”</p>
              </div>
              <div
                className={`pt-2.5 border-t flex items-center justify-between gap-2 ${
                  isLight ? 'border-slate-200' : 'border-white/10'
                }`}
              >
                <span className="text-[11px] font-semibold text-emerald-500">{h.source}</span>
                <a
                  href={h.url}
                  target="_blank"
                  rel="noreferrer"
                  title={lang === 'ms' ? 'Semak kesahihan hadis' : 'Verify hadith source'}
                  aria-label={`Verify ${h.source}`}
                  className={`p-1.5 rounded-lg border transition-colors ${iconBtnClass}`}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
