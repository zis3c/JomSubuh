import { useEffect, useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { cardClass, mutedTextClass } from '@/styles/theme';
import { LANDING_CONTENT } from './landingContent';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface InstallSectionProps {
  lang: 'ms' | 'en';
  isLight: boolean;
}

export default function InstallSection({ lang, isLight }: InstallSectionProps) {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const copy = LANDING_CONTENT[lang];
  const mutedText = mutedTextClass(isLight);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') setInstallPrompt(null);
  };

  return (
    <section
      id="install"
      className={`min-h-[calc(100svh-3.5rem)] flex flex-col justify-center py-14 px-4 sm:px-6 border-b ${
        isLight ? 'border-slate-200' : 'border-white/10'
      }`}
    >
      <div className="max-w-4xl mx-auto w-full space-y-8">
        <div className="text-center max-w-xl mx-auto space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-500">
            {copy.installTag}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {copy.installTitle}
          </h2>
          <p className={`text-xs sm:text-sm leading-relaxed ${mutedText}`}>{copy.installDesc}</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {copy.installCards.map((card) => (
            <div
              key={card.device}
              className={`rounded-2xl border p-6 space-y-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-500/40 ${cardClass(isLight)}`}
            >
              <div className="flex items-center gap-2 text-emerald-500">
                <Smartphone className="w-4 h-4" />
                <h3 className="text-sm sm:text-base font-bold">{card.device}</h3>
              </div>
              <p className={`text-xs leading-relaxed ${mutedText}`}>{card.steps}</p>
            </div>
          ))}
        </div>

        {installPrompt && (
          <div className="flex justify-center">
            <button type="button"
              onClick={() => void handleInstallClick()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-zinc-950 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>{lang === 'ms' ? 'Pasang JomSubuh Sekarang' : 'Install JomSubuh Now'}</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
