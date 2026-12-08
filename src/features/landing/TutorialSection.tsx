import { useState } from 'react';
import { cardClass, mutedTextClass } from '@/styles/theme';
import { LANDING_CONTENT } from './landingContent';

interface TutorialSectionProps {
  lang: 'ms' | 'en';
  isLight: boolean;
}

export default function TutorialSection({ lang, isLight }: TutorialSectionProps) {
  const copy = LANDING_CONTENT[lang];
  const mutedText = mutedTextClass(isLight);
  const [activeTab, setActiveTab] = useState<'walkthrough' | 'install'>('walkthrough');

  const videos = {
    walkthrough: {
      label: lang === 'ms' ? 'Cara Rekod Subuh' : 'Subuh Check-In Guide',
      poster: '/videos/tutorial/jomsubuh-tutorial-poster.jpg?v=20261207b',
      src: '/videos/tutorial/jomsubuh-tutorial.mp4?v=20261207b',
      ariaLabel: copy.tutorialTitle,
    },
    install: {
      label: lang === 'ms' ? 'Cara Pasang PWA' : 'How to Install PWA',
      poster: '/videos/install-pwa/jomsubuh-install-pwa-poster.jpg?v=20261207b',
      src: '/videos/install-pwa/jomsubuh-install-pwa.mp4?v=20261207b',
      ariaLabel: lang === 'ms' ? 'Cara Pasang JomSubuh (PWA)' : 'How to Install JomSubuh (PWA)',
    },
  } as const;

  const currentVideo = videos[activeTab];

  return (
    <section
      id="tutorial"
      className={`min-h-[calc(100svh-3.5rem)] flex flex-col justify-center py-8 sm:py-10 px-4 sm:px-6 border-b ${
        isLight ? 'border-slate-200' : 'border-white/10'
      }`}
    >
      <div className="max-w-5xl mx-auto w-full space-y-4 sm:space-y-5">
        <div className="text-center max-w-xl mx-auto space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-500">
            {copy.tutorialTag}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {copy.tutorialTitle}
          </h2>
          <p className={`text-xs sm:text-sm leading-relaxed ${mutedText}`}>{copy.tutorialDesc}</p>
        </div>

        <div className="flex justify-center">
          <div
            role="tablist"
            aria-label={lang === 'ms' ? 'Pilih video panduan' : 'Choose guide video'}
            className={`inline-flex items-center gap-1 rounded-full border p-1 ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-white/5 border-white/10'
            }`}
          >
            {(['walkthrough', 'install'] as const).map((tabKey) => {
              const selected = activeTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tabKey)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                    selected
                      ? 'bg-emerald-500 text-emerald-950'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  {videos[tabKey].label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 22.5rem reserves header + section padding + heading + tabs; keeps the 16:9 video inside one laptop viewport */}
        <div
          className={`mx-auto w-full overflow-hidden rounded-2xl border ${cardClass(isLight)} max-w-[min(54rem,max(20rem,calc((100svh-22.5rem)*16/9)))]`}
        >
          <video
            key={activeTab}
            className="w-full aspect-video bg-black"
            controls
            playsInline
            preload="none"
            poster={currentVideo.poster}
            aria-label={currentVideo.ariaLabel}
          >
            <source src={currentVideo.src} type="video/mp4" />
            {lang === 'ms'
              ? 'Pelayar anda tidak menyokong video ini.'
              : 'Your browser does not support this video.'}
          </video>
        </div>
      </div>
    </section>
  );
}
