import { useEffect, useMemo, useRef, useState } from 'react';
import { MonitorSmartphone } from 'lucide-react';
import {
  computeLiveSubuhCountdown,
  detectJakimZoneByCoords,
  fetchJakimSubuhWindow,
  type SubuhWindowInfo,
} from '@/services/jakimApi';
import {
  findNearbyMosques,
  getCurrentLocation,
  loadCachedMosque,
  saveCachedMosque,
  type NearbyMosque,
  type UserCoordinates,
} from '@/services/mosqueFinder';
import {
  deleteAccount,
  exportAccountData,
  fetchAttendanceHistory,
  fetchAttendanceSummary,
  fetchCurrentUser,
  logoutSession,
  type AttendanceRecordItem,
  type AuthUser,
  type SubuhSummary,
} from '@/services/apiClient';
import ConfirmModal from '@/components/ConfirmModal';
import SubuhCheckInModal from '@/features/checkin/SubuhCheckInModal';
import SettingsModal from '@/features/dashboard/SettingsModal';
import BadgesModal from '@/features/dashboard/BadgesModal';
import OwnerInspectorModal from '@/features/dashboard/OwnerInspectorModal';
import { cardClass } from '@/styles/theme';
import { useSingleActiveTab } from '@/utils/activeTab';
import DashboardHeader from './DashboardHeader';
import SubuhOverviewCard from './SubuhOverviewCard';
import RecordsCard from './RecordsCard';
import StreakPassportModal from './StreakPassportModal';
import { getBadgeProgress } from './streakBadges';

interface DashboardPageProps {
  user: AuthUser;
  onUserUpdated: (user: AuthUser) => void;
  lang: 'ms' | 'en';
  setLang: (lang: 'ms' | 'en') => void;
  isLight: boolean;
  setIsLight: (val: boolean) => void;
  onGoLanding: () => void;
  onLoggedOut: () => void;
}

const DISCOVERY_RADIUS_M = 3000;
const DEMO_SUBUH_ENABLED =
  import.meta.env.DEV && import.meta.env.VITE_DEMO_SUBUH_WINDOW === '1';
const DEMO_COORDS: UserCoordinates = {
  latitude: 3.1419,
  longitude: 101.6917,
  accuracyMeters: 8,
};
const DEMO_MOSQUE: NearbyMosque = {
  id: 'demo-mosque',
  name: 'Masjid Demo',
  type: 'masjid',
  latitude: 3.1419,
  longitude: 101.6917,
  distanceMeters: 12,
  googleMapsUrl: 'https://maps.google.com/?q=3.1419,101.6917',
};

function toMalaysiaDayKey(iso: string): string {
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/.test(iso);
  const date = new Date(hasTimezone ? iso : `${iso}Z`);
  return date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' });
}

export default function DashboardPage({
  user,
  onUserUpdated,
  lang,
  setLang,
  isLight,
  setIsLight,
  onGoLanding,
  onLoggedOut,
}: DashboardPageProps) {
  const [zone, setZone] = useState(() => {
    try {
      return localStorage.getItem('jomsubuh_last_zone') || 'WLY01';
    } catch {
      return 'WLY01';
    }
  });
  const [subuhWindow, setSubuhWindow] = useState<SubuhWindowInfo | null>(null);
  const [loadingJakim, setLoadingJakim] = useState(true);

  const [userCoords, setUserCoords] = useState<UserCoordinates | null>(
    DEMO_SUBUH_ENABLED ? DEMO_COORDS : null
  );
  const [nearestMosque, setNearestMosque] = useState<NearbyMosque | null>(() =>
    DEMO_SUBUH_ENABLED ? DEMO_MOSQUE : loadCachedMosque()
  );
  const [locating, setLocating] = useState(false);
  const locatingRef = useRef(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [history, setHistory] = useState<AttendanceRecordItem[]>([]);
  const [summary, setSummary] = useState<SubuhSummary | null>(null);
  const [isCheckInOpen, setIsCheckInOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [badgesOpen, setBadgesOpen] = useState(false);
  const [ownerOpen, setOwnerOpen] = useState(false);

  const [modalAction, setModalAction] = useState<'logout' | 'delete' | null>(null);
  const [modalBusy, setModalBusy] = useState(false);
  const [passportOpen, setPassportOpen] = useState(false);
  const [liveNowSec, setLiveNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [reminderEnabled, setReminderEnabled] = useState(() => {
    try {
      return (
        localStorage.getItem('jomsubuh_reminder_enabled') === '1' &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      );
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const id = window.setInterval(() => setLiveNowSec(Math.floor(Date.now() / 1000)), 1000);
    return () => window.clearInterval(id);
  }, []);

  const liveSubuh = subuhWindow
    ? computeLiveSubuhCountdown(subuhWindow, liveNowSec, lang)
    : null;

  const { blocked: tabBlocked, takeOver: takeOverTab } = useSingleActiveTab(true);
  const todayKey = toMalaysiaDayKey(new Date(liveNowSec * 1000).toISOString());
  const hasRecordedToday = useMemo(
    () =>
      history.some(
        (record) =>
          record.status !== 'rejected' &&
          toMalaysiaDayKey(record.server_received_at) === todayKey
      ),
    [history, todayKey]
  );

  useEffect(() => {
    if (!reminderEnabled || !subuhWindow || typeof Notification === 'undefined') return;
    if (Notification.permission !== 'granted') return;

    const secsUntilSubuh = subuhWindow.subuhTimestamp - liveNowSec;
    const todayKey = new Date().toISOString().slice(0, 10);

    if (secsUntilSubuh > 0 && secsUntilSubuh <= 15 * 60) {
      const preKey = `jomsubuh_notified_pre_${todayKey}`;
      if (!localStorage.getItem(preKey)) {
        localStorage.setItem(preKey, '1');
        new Notification('JomSubuh', {
          body:
            lang === 'ms'
              ? '15 minit lagi ke waktu Subuh. Bersiap sedia ke masjid.'
              : '15 minutes until Subuh. Get ready for the mosque.',
          icon: '/icon.svg',
        });
      }
    } else if (liveSubuh?.status === 'in_window') {
      const openKey = `jomsubuh_notified_open_${todayKey}`;
      if (!localStorage.getItem(openKey)) {
        localStorage.setItem(openKey, '1');
        new Notification('JomSubuh', {
          body:
            lang === 'ms'
              ? 'Waktu Subuh telah masuk! Rekod Subuh dibuka selama 15 minit.'
              : 'Subuh has begun! Recording is open for 15 minutes.',
          icon: '/icon.svg',
        });
      }
    }
  }, [reminderEnabled, subuhWindow, liveNowSec, liveSubuh?.status, lang]);

  const handleToggleReminder = async () => {
    if (reminderEnabled) {
      setReminderEnabled(false);
      try {
        localStorage.setItem('jomsubuh_reminder_enabled', '0');
      } catch {
        // Ignore
      }
      return;
    }
    if (typeof Notification === 'undefined') return;
    const perm =
      Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();
    if (perm === 'granted') {
      setReminderEnabled(true);
      try {
        localStorage.setItem('jomsubuh_reminder_enabled', '1');
      } catch {
        // Ignore
      }
    }
  };

  const currentStreak = summary?.current_streak ?? 0;
  const { current: currentBadge, next: nextBadge } = getBadgeProgress(currentStreak);

  useEffect(() => {
    if (!locationError) return;
    const timer = window.setTimeout(() => setLocationError(null), 4500);
    return () => window.clearTimeout(timer);
  }, [locationError]);

  useEffect(() => {
    fetchAttendanceHistory().then(setHistory);
    fetchAttendanceSummary().then(setSummary);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (DEMO_SUBUH_ENABLED) return;
    // A resumed PWA stays mounted, so re-detect on foreground or the distance goes stale.
    const onForeground = () => {
      if (document.visibilityState === 'visible' && !tabBlocked) {
        void handleAutoDetectLocation();
      }
    };
    if (!tabBlocked) void handleAutoDetectLocation();
    window.addEventListener('focus', onForeground);
    document.addEventListener('visibilitychange', onForeground);
    return () => {
      window.removeEventListener('focus', onForeground);
      document.removeEventListener('visibilitychange', onForeground);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabBlocked]);

  useEffect(() => {
    if (!tabBlocked) return;
    setIsCheckInOpen(false);
    setSettingsOpen(false);
    setBadgesOpen(false);
    setOwnerOpen(false);
    setPassportOpen(false);
    setModalAction(null);
  }, [tabBlocked]);

  useEffect(() => {
    let active = true;
    const verifySession = async () => {
      const me = await fetchCurrentUser();
      if (!active) return;
      try {
        if (!me && !localStorage.getItem('jomsubuh_access_token')) {
          onLoggedOut();
        }
      } catch {
        // Ignore storage errors
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void verifySession();
    };
    window.addEventListener('focus', verifySession);
    document.addEventListener('visibilitychange', onVisibility);
    const id = window.setInterval(() => void verifySession(), 25000);
    return () => {
      active = false;
      window.removeEventListener('focus', verifySession);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(id);
    };
  }, [onLoggedOut]);

  useEffect(() => {
    try {
      localStorage.setItem('jomsubuh_last_zone', zone);
    } catch {
      // Ignore storage errors
    }
    let active = true;
    setLoadingJakim(true);
    fetchJakimSubuhWindow(zone).then((info) => {
      if (active) {
        setSubuhWindow(info);
        setLoadingJakim(false);
      }
    });
    return () => {
      active = false;
    };
  }, [zone]);

  const handleAutoDetectLocation = async () => {
    if (DEMO_SUBUH_ENABLED) {
      setUserCoords(DEMO_COORDS);
      setNearestMosque(DEMO_MOSQUE);
      setLocationError(null);
      return;
    }
    if (locatingRef.current) return;
    locatingRef.current = true;
    setLocating(true);
    setLocationError(null);
    const minSpin = new Promise((resolve) => setTimeout(resolve, 450));
    try {
      const coords = await getCurrentLocation(true);
      setUserCoords(coords);

      const [zoneResult, mosqueResult] = await Promise.allSettled([
        detectJakimZoneByCoords(coords.latitude, coords.longitude),
        findNearbyMosques(coords.latitude, coords.longitude, DISCOVERY_RADIUS_M),
      ]);

      if (zoneResult.status === 'fulfilled' && zoneResult.value) {
        setZone(zoneResult.value);
      }

      if (mosqueResult.status === 'rejected') {
        throw mosqueResult.reason;
      }

      const mosques = mosqueResult.value;
      if (mosques.length > 0) {
        setNearestMosque(mosques[0]);
        saveCachedMosque(mosques[0]);
      } else {
        setNearestMosque(null);
        saveCachedMosque(null);
        setLocationError(
          lang === 'ms'
            ? 'Tiada surau atau masjid ditemui berdekatan.'
            : 'No surau or mosque found nearby.'
        );
      }
    } catch (err) {
      setLocationError(err instanceof Error ? err.message : 'Gagal mengesan lokasi.');
    } finally {
      locatingRef.current = false;
      await minSpin;
      setLocating(false);
    }
  };

  const handleConfirmModal = async () => {
    setModalBusy(true);
    try {
      if (modalAction === 'logout') {
        await logoutSession();
        onLoggedOut();
      } else if (modalAction === 'delete') {
        await deleteAccount();
        onLoggedOut();
      }
    } finally {
      setModalBusy(false);
      setModalAction(null);
    }
  };

  const handleClearLocalCache = () => {
    try {
      localStorage.removeItem('jomsubuh_last_zone');
    } catch {
      // Ignore
    }
    saveCachedMosque(null);
    setNearestMosque(null);
    void handleAutoDetectLocation();
  };

  const handleExport = async () => {
    const payload = await exportAccountData();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jomsubuh-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className={`flex-1 min-h-0 overflow-hidden flex flex-col transition-colors duration-300 ${
        isLight ? 'bg-[#F8FAFC] text-slate-900' : 'bg-[#090C0B] text-zinc-100'
      }`}
    >
      <DashboardHeader
        user={user}
        lang={lang}
        setLang={setLang}
        isLight={isLight}
        setIsLight={setIsLight}
        locating={locating}
        reminderEnabled={reminderEnabled}
        onGoLanding={onGoLanding}
        onRefreshLocation={() => void handleAutoDetectLocation()}
        onToggleReminder={() => void handleToggleReminder()}
        onOpenOwner={() => setOwnerOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onLogout={() => setModalAction('logout')}
        onUserUpdated={onUserUpdated}
        onOpenPassport={() => setPassportOpen(true)}
      />

      <main
        data-lenis-prevent
        className="flex-1 min-h-0 max-w-5xl w-full mx-auto px-3 sm:px-6 pt-2.5 sm:pt-4 pb-2.5 sm:pb-4 overflow-y-auto overflow-x-hidden overscroll-contain flex flex-col gap-2.5 sm:gap-4"
      >
        {tabBlocked ? (
          <div className="flex-1 flex items-center justify-center">
            <div
              className={`w-full max-w-sm rounded-2xl border p-5 text-center space-y-3 ${cardClass(isLight)}`}
            >
              <div
                className={`mx-auto w-11 h-11 rounded-xl flex items-center justify-center ${
                  isLight
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-emerald-500/12 text-emerald-400'
                }`}
              >
                <MonitorSmartphone className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-extrabold tracking-tight">
                  {lang === 'ms'
                    ? 'JomSubuh sudah dibuka dalam tab lain'
                    : 'JomSubuh is open in another tab'}
                </p>
                <p
                  className={`text-[11px] leading-relaxed ${
                    isLight ? 'text-slate-500' : 'text-zinc-400'
                  }`}
                >
                  {lang === 'ms'
                    ? 'Hanya satu tab boleh aktif untuk akaun ini dalam pelayar ini. Klik butang di bawah untuk teruskan di sini.'
                    : 'Only one tab can be active for this account in this browser. Use the button below to continue here.'}
                </p>
              </div>
              <button
                type="button"
                onClick={takeOverTab}
                className="w-full h-9 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold transition-colors"
              >
                {lang === 'ms' ? 'Guna Tab Ini' : 'Use This Tab'}
              </button>
            </div>
          </div>
        ) : (
          <>
            <SubuhOverviewCard
              zone={zone}
              subuhWindow={subuhWindow}
              loadingJakim={loadingJakim}
              liveSubuh={liveSubuh}
              nearestMosque={nearestMosque}
              locating={locating}
              hasRecordedToday={hasRecordedToday}
              lang={lang}
              isLight={isLight}
              onCheckIn={() => setIsCheckInOpen(true)}
            />

            <RecordsCard
              history={history}
              summary={summary}
              currentStreak={currentStreak}
              currentBadge={currentBadge}
              nextBadge={nextBadge}
              userName={user.display_name || user.email}
              lang={lang}
              isLight={isLight}
              onOpenBadges={() => setBadgesOpen(true)}
            />
          </>
        )}
      </main>

      <SubuhCheckInModal
        isOpen={isCheckInOpen}
        onClose={() => setIsCheckInOpen(false)}
        selectedMosque={nearestMosque}
        subuhWindow={subuhWindow}
        initialCoords={userCoords}
        user={user}
        onRecordCreated={(rec) => {
          setHistory((prev) => [rec, ...prev]);
          fetchAttendanceSummary().then(setSummary);
        }}
        lang={lang}
        isLight={isLight}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        userEmail={user.email}
        history={history}
        lang={lang}
        isLight={isLight}
        onClearLocalCache={handleClearLocalCache}
        onExportData={() => void handleExport()}
        onRequestDeleteAccount={() => setModalAction('delete')}
      />

      <BadgesModal
        isOpen={badgesOpen}
        onClose={() => setBadgesOpen(false)}
        streakDays={currentStreak}
        lang={lang}
        isLight={isLight}
      />

      <OwnerInspectorModal
        isOpen={ownerOpen}
        onClose={() => setOwnerOpen(false)}
        lang={lang}
        isLight={isLight}
      />

      <ConfirmModal
        isOpen={modalAction !== null}
        title={
          modalAction === 'delete'
            ? lang === 'ms'
              ? 'Padam Akaun & Semua Rekod?'
              : 'Delete Account & All Records?'
            : lang === 'ms'
            ? 'Log Keluar dari JomSubuh?'
            : 'Log Out of JomSubuh?'
        }
        message={
          modalAction === 'delete'
            ? lang === 'ms'
              ? 'Tindakan ini kekal. Semua rekod kehadiran Subuh dan foto bukti anda akan dipadam sepenuhnya.'
              : 'This action is permanent. All your Subuh attendance records and evidence photos will be deleted.'
            : lang === 'ms'
            ? 'Anda perlu log masuk semula menggunakan akaun Google anda untuk mengakses rekod Subuh.'
            : 'You will need to sign in again with your Google account to access your Subuh records.'
        }
        confirmLabel={
          modalAction === 'delete'
            ? lang === 'ms'
              ? 'Ya, Padam Semua'
              : 'Yes, Delete All'
            : lang === 'ms'
            ? 'Log Keluar'
            : 'Log Out'
        }
        cancelLabel={lang === 'ms' ? 'Batal' : 'Cancel'}
        danger={modalAction === 'delete'}
        tone={modalAction === 'delete' ? 'rose' : 'amber'}
        busy={modalBusy}
        isLight={isLight}
        onConfirm={() => void handleConfirmModal()}
        onCancel={() => setModalAction(null)}
      />

      <StreakPassportModal
        isOpen={passportOpen}
        user={user}
        summary={summary}
        currentStreak={currentStreak}
        currentBadge={currentBadge}
        nextBadge={nextBadge}
        lang={lang}
        isLight={isLight}
        onClose={() => setPassportOpen(false)}
      />

      {locationError && (
        <div
          role="status"
          className={`fixed bottom-4 right-4 z-50 max-w-xs rounded-xl border px-3.5 py-2.5 text-xs shadow-2xl flex items-center justify-between gap-3 animate-fade-in ${
            isLight
              ? 'bg-white border-amber-300 text-amber-900'
              : 'bg-[#141A18] border-amber-500/40 text-amber-300'
          }`}
        >
          <span>{locationError}</span>
          <button type="button"
            onClick={() => setLocationError(null)}
            aria-label="Dismiss"
            className="text-[11px] font-bold opacity-70 hover:opacity-100 shrink-0"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
