import { cardClass, mutedTextClass } from '@/styles/theme';
import { LANDING_CONTENT } from './landingContent';

interface TutorialSectionProps {
  lang: 'ms' | 'en';
  isLight: boolean;
}

export default function TutorialSection({ lang, isLight }: TutorialSectionProps) {
  const copy = LANDING_CONTENT[lang];
  const mutedText = mutedTextClass(isLight);

  return (
    <section
      id="tutorial"
      className={`min-h-[calc(100svh-3.5rem)] flex flex-col justify-center py-14 px-4 sm:px-6 border-b ${
        isLight ? 'border-slate-200' : 'border-white/10'
      }`}
    >
      <div className="max-w-5xl mx-auto w-full space-y-8">
        <div className="text-center max-w-xl mx-auto space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-500">
            {copy.tutorialTag}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {copy.tutorialTitle}
          </h2>
          <p className={`text-xs sm:text-sm leading-relaxed ${mutedText}`}>{copy.tutorialDesc}</p>
        </div>

        {/* 20rem reserves header + section padding + heading; keeps the 16:9 video inside one viewport */}
        <div
          className={`mx-auto w-full overflow-hidden rounded-2xl border ${cardClass(isLight)} max-w-[min(56rem,max(20rem,calc((100svh-20rem)*16/9)))]`}
        >
          <video
            className="w-full aspect-video bg-black"
            controls
            playsInline
            preload="none"
            poster="/videos/jomsubuh-tutorial-poster.jpg?v=20261206b"
            aria-label={copy.tutorialTitle}
          >
            <source src="/videos/jomsubuh-tutorial.mp4?v=20261206b" type="video/mp4" />
            {lang === 'ms'
              ? 'Pelayar anda tidak menyokong video ini.'
              : 'Your browser does not support this video.'}
          </video>
        </div>
      </div>
    </section>
  );
}
