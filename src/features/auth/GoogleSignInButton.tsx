import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  loginWithGoogleCredential,
  redeemPwaHandoffCode,
  type AuthUser,
} from '@/services/apiClient';

interface GoogleSignInButtonProps {
  onSuccess: (user: AuthUser) => void;
  lang: 'ms' | 'en';
  isLight: boolean;
  mode?: 'signin' | 'signup';
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (cfg: {
            client_id: string;
            callback: (res: { credential: string }) => void;
          }) => void;
          renderButton: (el: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

function friendlyAuthError(raw: string, lang: 'ms' | 'en'): string {
  const lower = raw.toLowerCase();
  if (lower.includes('too early') || lower.includes('clock')) {
    return lang === 'ms'
      ? 'Sila semak jam peranti anda atau cuba log masuk sekali lagi.'
      : 'Please check your device clock or try signing in again.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return lang === 'ms'
      ? 'Pelayan log masuk tidak dapat dihubungi buat masa ini.'
      : 'Sign-in server is currently unreachable.';
  }
  return lang === 'ms'
    ? 'Log masuk Google tidak berjaya. Sila cuba lagi.'
    : 'Google sign-in failed. Please try again.';
}

export default function GoogleSignInButton({
  onSuccess,
  lang,
  isLight,
  mode = 'signin',
}: GoogleSignInButtonProps) {
  const clientId =
    import.meta.env.DEV && import.meta.env.VITE_DEV_LOGIN === 'true'
      ? ''
      : import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
  const btnRef = useRef<HTMLDivElement | null>(null);
  const onSuccessRef = useRef(onSuccess);
  const langRef = useRef(lang);
  onSuccessRef.current = onSuccess;
  langRef.current = lang;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [handoffOpen, setHandoffOpen] = useState(false);
  const [handoffCode, setHandoffCode] = useState('');
  const [handoffBusy, setHandoffBusy] = useState(false);
  const [handoffError, setHandoffError] = useState<string | null>(null);
  const isIosStandalone =
    typeof window !== 'undefined' &&
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);

  useEffect(() => {
    if (!clientId || !btnRef.current || isIosStandalone) return;

    const initGis = () => {
      if (!window.google?.accounts?.id || !btnRef.current) return;
      btnRef.current.innerHTML = '';
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          const activeLang = langRef.current;
          if (!response?.credential) {
            setError(
              activeLang === 'ms'
                ? 'Log masuk Google tidak memulangkan token pengesahan. Sila cuba dalam pelayar Safari/Chrome.'
                : 'Google sign-in did not return a credential token. Please try in Safari or Chrome.'
            );
            return;
          }
          setLoading(true);
          setError(null);
          try {
            const { user } = await loginWithGoogleCredential(response.credential);
            onSuccessRef.current(user);
          } catch (err) {
            const msg = err instanceof Error ? err.message : '';
            setError(friendlyAuthError(msg, activeLang));
          } finally {
            setLoading(false);
          }
        },
      });
      window.google.accounts.id.renderButton(btnRef.current, {
        theme: isLight ? 'outline' : 'filled_black',
        size: mode === 'signup' ? 'large' : 'medium',
        shape: 'pill',
        text: mode === 'signup' ? 'signup_with' : 'signin',
        width: mode === 'signup' ? 220 : 108,
      });
    };

    if (window.google?.accounts?.id) {
      initGis();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>('script[data-gis-script="true"]');
    if (existing) {
      existing.addEventListener('load', initGis);
      return () => existing.removeEventListener('load', initGis);
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.gisScript = 'true';
    script.addEventListener('load', initGis);
    document.head.appendChild(script);

    return () => script.removeEventListener('load', initGis);
  }, [clientId, isIosStandalone, isLight, mode]);

  const handleDevSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const { user } = await loginWithGoogleCredential('dev:jemaah@jomsubuh.my');
      onSuccess(user);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setError(friendlyAuthError(msg, lang));
    } finally {
      setLoading(false);
    }
  };

  const handleRedeemHandoff = async () => {
    const code = handoffCode.replace(/\D/g, '').slice(0, 8);
    if (code.length !== 8) {
      setHandoffError(
        lang === 'ms' ? 'Masukkan kod 8 digit yang sah.' : 'Enter a valid 8-digit code.'
      );
      return;
    }
    setHandoffBusy(true);
    setHandoffError(null);
    try {
      const user = await redeemPwaHandoffCode(code);
      setHandoffOpen(false);
      setHandoffCode('');
      onSuccessRef.current(user);
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      setHandoffError(
        message ||
          (lang === 'ms'
            ? 'Kod tidak sah atau sudah tamat tempoh.'
            : 'Invalid or expired code.')
      );
    } finally {
      setHandoffBusy(false);
    }
  };

  const errorPopover = error ? (
    <div
      role="alert"
      className={`fixed top-16 right-4 z-50 max-w-xs rounded-xl border px-3.5 py-2.5 text-xs shadow-2xl flex items-start justify-between gap-2 animate-fade-in ${
        isLight
          ? 'bg-white border-amber-300 text-amber-900'
          : 'bg-[#141A18] border-amber-500/40 text-amber-300'
      }`}
    >
      <span>{error}</span>
      <button
        onClick={() => setError(null)}
        aria-label="Dismiss error"
        className="text-[11px] font-bold opacity-70 hover:opacity-100 shrink-0"
      >
        ✕
      </button>
    </div>
  ) : null;

  const label =
    mode === 'signup'
      ? lang === 'ms'
        ? 'Daftar'
        : 'Sign up'
      : lang === 'ms'
      ? 'Log Masuk'
      : 'Sign In';

  if (isIosStandalone) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setHandoffOpen(true);
          }}
          className={`h-8 inline-flex items-center gap-1.5 px-3 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 transition-all ${
            isLight
              ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800 shadow-sm'
              : 'bg-[#111615] hover:bg-white/[0.08] border-white/15 text-zinc-100'
          }`}
        >
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.7-2.4 3.6v3h3.8c2.2-2 3.6-5 3.6-8.8z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.2 0 6-1.1 8-2.9l-3.8-3c-1.1.7-2.5 1.2-4.2 1.2-3.2 0-6-2.2-7-5.1H1.1v3.1C3.1 21.3 7.2 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5 14.2c-.2-.7-.4-1.4-.4-2.2s.1-1.5.4-2.2V6.7H1.1C.4 8.3 0 10.1 0 12s.4 3.7 1.1 5.3L5 14.2z"
            />
            <path
              fill="#EA4335"
              d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.5-3.5C18 1.1 15.2 0 12 0 7.2 0 3.1 2.7 1.1 6.7L5 9.8c1-2.9 3.8-5 7-5z"
            />
          </svg>
          <span>{label}</span>
        </button>
        {errorPopover}
        {handoffOpen &&
          createPortal(
            <div
              className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
            onClick={() => setHandoffOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={
                lang === 'ms' ? 'Log masuk melalui Safari' : 'Sign in through Safari'
              }
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-sm rounded-2xl border p-5 shadow-2xl space-y-4 animate-fade-in ${
                isLight
                  ? 'bg-white border-slate-200 text-slate-900'
                  : 'bg-[#111615] border-white/15 text-zinc-100'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-extrabold tracking-tight">
                    {lang === 'ms' ? 'Log masuk melalui Safari' : 'Sign in through Safari'}
                  </h3>
                  <p className="text-[11px] opacity-60 mt-1">
                    {lang === 'ms'
                      ? 'PWA iOS tidak menyokong Google Sign-In. Jana kod sekali guna di Safari.'
                      : 'iOS PWA does not support Google Sign-In. Generate a one-time code in Safari.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHandoffOpen(false)}
                  aria-label="Close"
                  className={`p-1.5 rounded-lg border transition-colors ${
                    isLight
                      ? 'border-slate-200 hover:bg-slate-100'
                      : 'border-white/10 hover:bg-white/10'
                  }`}
                >
                  ✕
                </button>
              </div>

              <ol className="space-y-2 text-xs leading-relaxed opacity-80">
                <li>
                  {lang === 'ms' ? '1. Buka' : '1. Open'}{' '}
                  <a
                    href={window.location.origin}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-500 underline break-all"
                  >
                    {window.location.origin}
                  </a>{' '}
                  {lang === 'ms' ? 'dalam Safari.' : 'in Safari.'}
                </li>
                <li>
                  {lang === 'ms'
                    ? '2. Log masuk Google, buka Tetapan, tekan "Kod Log Masuk PWA".'
                    : '2. Sign in with Google, open Settings, tap "PWA Sign-In Code".'}
                </li>
                <li>
                  {lang === 'ms'
                    ? '3. Masukkan kod 8 digit di bawah.'
                    : '3. Enter the 8-digit code below.'}
                </li>
              </ol>

              <input
                value={handoffCode}
                onChange={(e) => {
                  setHandoffCode(e.target.value.replace(/\D/g, '').slice(0, 8));
                  setHandoffError(null);
                }}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={8}
                placeholder="12345678"
                className={`w-full h-11 rounded-xl border text-center text-lg font-bold tracking-[0.35em] tabular-nums outline-none ${
                  isLight
                    ? 'bg-slate-50 border-slate-200 text-slate-900'
                    : 'bg-[#090C0B] border-white/10 text-zinc-100'
                }`}
              />

              {handoffError && (
                <p className="text-[11px] font-semibold text-amber-500">{handoffError}</p>
              )}

              <button
                type="button"
                onClick={() => void handleRedeemHandoff()}
                disabled={handoffBusy || handoffCode.length !== 8}
                className="w-full h-9 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 text-xs font-bold transition-colors"
              >
                {handoffBusy
                  ? '...'
                  : lang === 'ms'
                  ? 'Sahkan Kod'
                  : 'Verify Code'}
              </button>
            </div>
            </div>,
            document.body
          )}
      </>
    );
  }

  if (clientId) {
    return (
      <>
        <div
          key={`${isLight ? 'light' : 'dark'}-${mode}`}
          ref={btnRef}
          className="min-h-[36px] min-w-[108px] flex items-center justify-end"
        />
        {errorPopover}
      </>
    );
  }

  return (
    <>
      <button
        onClick={handleDevSignIn}
        disabled={loading}
        className={`h-8 inline-flex items-center gap-1.5 px-3 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 transition-all ${
          isLight
            ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800 shadow-sm'
            : 'bg-[#111615] hover:bg-white/[0.08] border-white/15 text-zinc-100'
        }`}
      >
        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.7-2.4 3.6v3h3.8c2.2-2 3.6-5 3.6-8.8z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.2 0 6-1.1 8-2.9l-3.8-3c-1.1.7-2.5 1.2-4.2 1.2-3.2 0-6-2.2-7-5.1H1.1v3.1C3.1 21.3 7.2 24 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5 14.2c-.2-.7-.4-1.4-.4-2.2s.1-1.5.4-2.2V6.7H1.1C.4 8.3 0 10.1 0 12s.4 3.7 1.1 5.3L5 14.2z"
          />
          <path
            fill="#EA4335"
            d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.5-3.5C18 1.1 15.2 0 12 0 7.2 0 3.1 2.7 1.1 6.7L5 9.8c1-2.9 3.8-5 7-5z"
          />
        </svg>
        <span>{loading ? '...' : label}</span>
      </button>
      {errorPopover}
    </>
  );
}
