import { Home, RefreshCw, WifiOff, AlertCircle } from 'lucide-react';

interface ErrorPageProps {
  code?: '404' | '500' | 'offline';
  lang?: 'ms' | 'en';
  isLight?: boolean;
  onGoHome?: () => void;
  onRetry?: () => void;
}

export default function ErrorPage({
  code = '404',
  lang = 'ms',
  isLight = false,
  onGoHome,
  onRetry,
}: ErrorPageProps) {
  const isOffline = code === 'offline';
  const isServer = code === '500';

  const title = isOffline
    ? lang === 'ms'
      ? 'Tiada Sambungan Internet'
      : 'No Internet Connection'
    : isServer
    ? lang === 'ms'
      ? 'Sesuatu Tidak Kena'
      : 'Something Went Wrong'
    : lang === 'ms'
    ? 'Halaman Tidak Ditemui'
    : 'Page Not Found';

  const desc = isOffline
    ? lang === 'ms'
      ? 'Sila sambungkan peranti anda ke internet dan cuba muat semula halaman.'
      : 'Please connect your device to the internet and try reloading the page.'
    : isServer
    ? lang === 'ms'
      ? 'Paparan mengalami ralat tidak dijangka. Sila muat semula atau kembali ke halaman utama.'
      : 'An unexpected display error occurred. Please reload or return to the home page.'
    : lang === 'ms'
    ? 'Pautan yang anda buka tidak wujud atau telah dipindahkan.'
    : 'The page you are looking for does not exist or has been moved.';

  return (
    <div
      className={`min-h-[100svh] flex items-center justify-center p-4 transition-colors ${
        isLight ? 'bg-[#F8FAFC] text-slate-900' : 'bg-[#090C0B] text-zinc-100'
      }`}
    >
      <div
        className={`w-full max-w-md rounded-2xl border p-6 sm:p-8 text-center space-y-5 shadow-xl ${
          isLight ? 'bg-white border-slate-200' : 'bg-[#111615] border-white/10'
        }`}
      >
        <div className="flex justify-center">
          <div
            className={`w-12 h-12 rounded-2xl border flex items-center justify-center ${
              isOffline
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                : isServer
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
            }`}
          >
            {isOffline ? (
              <WifiOff className="w-5 h-5" />
            ) : isServer ? (
              <AlertCircle className="w-5 h-5" />
            ) : (
              <span className="text-sm font-extrabold tabular-nums">404</span>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <h1 className="text-xl font-extrabold tracking-tight">{title}</h1>
          <p className={`text-xs sm:text-sm leading-relaxed ${isLight ? 'text-slate-500' : 'text-zinc-400'}`}>
            {desc}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={onRetry ?? (() => window.location.reload())}
            className={`h-9 px-4 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
              isLight
                ? 'border-slate-200 hover:bg-slate-100 text-slate-700'
                : 'border-white/10 hover:bg-white/[0.06] text-zinc-200'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{lang === 'ms' ? 'Cuba Semula' : 'Try Again'}</span>
          </button>
          <button
            type="button"
            onClick={
              onGoHome ??
              (() => {
                window.location.href = '/';
              })
            }
            className="h-9 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Home className="w-3.5 h-3.5" />
            <span>{lang === 'ms' ? 'Halaman Utama' : 'Back to Home'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
