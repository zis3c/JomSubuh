import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import {
  subscribePwaInstallPrompt,
  triggerPwaInstallPrompt,
  type BeforeInstallPromptEvent,
} from '@/utils/pwa';

interface InstallBannerProps {
  lang: 'ms' | 'en';
  isLight: boolean;
}

export default function InstallBanner({ lang, isLight }: InstallBannerProps) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    return subscribePwaInstallPrompt(setDeferredPrompt);
  }, []);

  if (!deferredPrompt || dismissed) return null;

  const handleInstall = async () => {
    await triggerPwaInstallPrompt();
  };

  return (
    <div
      className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[min(92vw,420px)] rounded-2xl border px-4 py-3 shadow-2xl backdrop-blur-md flex items-center justify-between gap-3 animate-fade-in ${
        isLight
          ? 'bg-white/95 border-slate-200 text-slate-900'
          : 'bg-[#111615]/95 border-white/15 text-zinc-100'
      }`}
    >
      <div className="min-w-0">
        <p className="text-xs font-extrabold truncate">
          {lang === 'ms' ? 'Pasang JomSubuh (PWA)' : 'Install JomSubuh (PWA)'}
        </p>
        <p className="text-[11px] opacity-70 truncate">
          {lang === 'ms'
            ? 'Akses pantas dari skrin utama tanpa APK.'
            : 'Quick home-screen access, no APK needed.'}
        </p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button type="button"
          onClick={() => void handleInstall()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-extrabold bg-emerald-500 hover:bg-emerald-400 text-emerald-950 transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{lang === 'ms' ? 'Pasang' : 'Install'}</span>
        </button>
        <button type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss install banner"
          className="p-1.5 rounded-full hover:bg-emerald-500/10 opacity-65"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
