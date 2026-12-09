export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
const installListeners = new Set<(prompt: BeforeInstallPromptEvent | null) => void>();
let captureInitialized = false;

function notifyInstallListeners(): void {
  for (const listener of installListeners) {
    listener(deferredInstallPrompt);
  }
}

export function initPwaInstallCapture(): void {
  if (captureInitialized || typeof window === 'undefined') return;
  captureInitialized = true;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    deferredInstallPrompt = e as BeforeInstallPromptEvent;
    notifyInstallListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    notifyInstallListeners();
  });
}

export function subscribePwaInstallPrompt(
  listener: (prompt: BeforeInstallPromptEvent | null) => void
): () => void {
  initPwaInstallCapture();
  installListeners.add(listener);
  listener(deferredInstallPrompt);
  return () => {
    installListeners.delete(listener);
  };
}

export async function triggerPwaInstallPrompt(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredInstallPrompt) return 'unavailable';
  await deferredInstallPrompt.prompt();
  const choice = await deferredInstallPrompt.userChoice;
  if (choice.outcome === 'accepted') {
    deferredInstallPrompt = null;
    notifyInstallListeners();
  }
  return choice.outcome;
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    Boolean(nav.standalone) ||
    Boolean(window.matchMedia?.('(display-mode: standalone)').matches)
  );
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function isIosStandalonePwa(): boolean {
  return isStandalonePwa() && isIosDevice();
}

export function getSignInSiteOrigin(): string {
  if (typeof window === 'undefined') return 'https://jomsubuh.tech';
  return /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)
    ? window.location.origin
    : 'https://jomsubuh.tech';
}

