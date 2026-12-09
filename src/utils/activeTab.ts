import { useCallback, useEffect, useState } from 'react';
import { isStandalonePwa } from '@/utils/pwa';

const LOCK_KEY = isStandalonePwa() ? 'jomsubuh_active_tab_pwa' : 'jomsubuh_active_tab';
const TAB_ID_KEY = 'jomsubuh_tab_id';
const HEARTBEAT_MS = 5000;
const STALE_MS = 20000;

interface TabLock {
  id: string;
  ts: number;
}

let fallbackTabId: string | null = null;

function randomId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
}

export function getTabId(): string {
  try {
    const existing = sessionStorage.getItem(TAB_ID_KEY);
    if (existing) return existing;
    const id = randomId();
    sessionStorage.setItem(TAB_ID_KEY, id);
    return id;
  } catch {
    if (!fallbackTabId) fallbackTabId = randomId();
    return fallbackTabId;
  }
}

function readLock(): TabLock | null {
  try {
    const raw = localStorage.getItem(LOCK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TabLock> | null;
    return typeof parsed?.id === 'string' && typeof parsed?.ts === 'number'
      ? { id: parsed.id, ts: parsed.ts }
      : null;
  } catch {
    return null;
  }
}

function writeLock(): void {
  try {
    localStorage.setItem(LOCK_KEY, JSON.stringify({ id: getTabId(), ts: Date.now() }));
  } catch {
    // Storage can be unavailable (private mode/quota); the active-tab guard degrades gracefully.
  }
}

export function claimActiveTab(): void {
  writeLock();
}

export function releaseActiveTab(): void {
  const lock = readLock();
  if (lock && lock.id === getTabId()) {
    try {
      localStorage.removeItem(LOCK_KEY);
    } catch {
      // Ignore storage errors.
    }
  }
}

function isBlockedByOtherTab(): boolean {
  const lock = readLock();
  return (
    lock !== null &&
    lock.id !== getTabId() &&
    Date.now() - lock.ts < STALE_MS
  );
}

export function useSingleActiveTab(enabled: boolean): {
  blocked: boolean;
  takeOver: () => void;
} {
  const [blocked, setBlocked] = useState(() => enabled && isBlockedByOtherTab());

  const evaluate = useCallback(() => {
    if (isBlockedByOtherTab()) {
      setBlocked(true);
    } else {
      writeLock();
      setBlocked(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      releaseActiveTab();
      setBlocked(false);
      return;
    }

    evaluate();

    const heartbeat = window.setInterval(evaluate, HEARTBEAT_MS);
    const onStorage = (event: StorageEvent) => {
      if (event.key === LOCK_KEY) evaluate();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') evaluate();
    };
    const onPageHide = () => releaseActiveTab();

    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.clearInterval(heartbeat);
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pagehide', onPageHide);
      releaseActiveTab();
    };
  }, [enabled, evaluate]);

  const takeOver = useCallback(() => {
    writeLock();
    setBlocked(false);
  }, []);

  return { blocked, takeOver };
}
