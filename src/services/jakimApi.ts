export interface JakimPrayerDay {
  day: number;
  hijri: string;
  fajr: number; // Unix timestamp (seconds)
  syuruk: number; // Unix timestamp (seconds)
}

export const SUBUH_CHECKIN_GRACE_SECONDS = 15 * 60;
const DEMO_SUBUH_WINDOW =
  import.meta.env.DEV &&
  import.meta.env.MODE !== 'test' &&
  import.meta.env.VITE_DEMO_SUBUH_WINDOW === '1';
const DEMO_WINDOW_KEY = 'jomsubuh_demo_subuh_start';

export function computeLiveSubuhCountdown(
  info: Pick<SubuhWindowInfo, 'subuhTimestamp' | 'checkInCloseTimestamp'>,
  nowSec = Math.floor(Date.now() / 1000),
  lang: 'ms' | 'en' = 'ms'
): { status: SubuhWindowInfo['status']; countdownText: string } {
  const fmt = (diffSec: number) => {
    const s = Math.max(0, Math.floor(diffSec));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    if (hrs > 0) {
      return lang === 'ms'
        ? `${hrs}j ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`
        : `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
    }
    return `${mins}m ${String(secs).padStart(2, '0')}s`;
  };

  if (nowSec < info.subuhTimestamp) {
    return {
      status: 'before_subuh',
      countdownText:
        lang === 'ms'
          ? `${fmt(info.subuhTimestamp - nowSec)} lagi ke Subuh`
          : `${fmt(info.subuhTimestamp - nowSec)} until Subuh`,
    };
  }
  if (nowSec <= info.checkInCloseTimestamp) {
    return {
      status: 'in_window',
      countdownText:
        lang === 'ms'
          ? `Ditutup dalam ${fmt(info.checkInCloseTimestamp - nowSec)}`
          : `Closes in ${fmt(info.checkInCloseTimestamp - nowSec)}`,
    };
  }
  return {
    status: 'after_syuruk',
    countdownText:
      lang === 'ms'
        ? 'Tamat tempoh 15 minit selepas azan'
        : '15-minute post-Azan window closed',
  };
}

export interface SubuhWindowInfo {
  zone: string;
  zoneName: string;
  hijriDate: string;
  subuhTime: string;
  syurukTime: string;
  checkInCloseTime: string;
  subuhTimestamp: number;
  syurukTimestamp: number;
  checkInCloseTimestamp: number;
  status: 'before_subuh' | 'in_window' | 'after_syuruk';
  countdownText: string;
  source: 'jakim-live' | 'fallback';
}

export const MALAYSIA_ZONES: { code: string; name: string }[] = [
  { code: 'WLY01', name: 'Kuala Lumpur & Putrajaya' },
  { code: 'SGR01', name: 'Gombak, Petaling, Sepang, Hulu Langat, Hulu Selangor, Shah Alam' },
  { code: 'SGR02', name: 'Kuala Selangor, Sabak Bernam' },
  { code: 'SGR03', name: 'Klang, Kuala Langat' },
  { code: 'PRK02', name: 'Kuala Kangsar, Sg. Siput, Ipoh, Batu Gajah, Kampar' },
  { code: 'PNG01', name: 'Seluruh Negeri Pulau Pinang' },
  { code: 'JHR02', name: 'Johor Bahru, Kota Tinggi, Mersing, Kulai' },
  { code: 'KDH01', name: 'Kota Setar, Kubang Pasu, Pokok Sena' },
  { code: 'KTN01', name: 'Bachok, Kota Bharu, Machang, Pasir Mas, Pasir Puteh, Tanah Merah, Tumpat' },
  { code: 'TRG01', name: 'Kuala Terengganu, Marang, Kuala Nerus' },
  { code: 'MLK01', name: 'Seluruh Negeri Melaka' },
  { code: 'NSN02', name: 'Jelebu, Kuala Pilah, Rembau, Seremban, Port Dickson' },
  { code: 'PHG02', name: 'Kuantan, Pekan, Muadzam Shah' },
  { code: 'SBH07', name: 'Kota Kinabalu, Ranau, Kota Belud, Tuaran, Penampang, Papar, Putatan' },
  { code: 'SWK08', name: 'Kuching, Bau, Lundu, Samarahan' },
];

function formatUnixTime(unixSeconds: number): string {
  const date = new Date(unixSeconds * 1000);
  return date.toLocaleTimeString('en-MY', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatDiff(seconds: number): string {
  const abs = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(abs / 3600);
  const mins = Math.floor((abs % 3600) / 60);
  if (hrs > 0) return `${hrs}j ${mins}m`;
  return `${mins}m`;
}

const zoneCoordCache = new Map<string, string>();

export async function detectJakimZoneByCoords(lat: number, lng: number): Promise<string | null> {
  if (DEMO_SUBUH_WINDOW) return 'WLY01';
  const rLat = (Math.round(lat * 1000) / 1000).toFixed(3);
  const rLng = (Math.round(lng * 1000) / 1000).toFixed(3);
  const cacheKey = `${rLat},${rLng}`;
  const cached = zoneCoordCache.get(cacheKey);
  if (cached) return cached;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(`https://api.waktusolat.app/zones/${rLat}/${rLng}`, {
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { zone?: string };
    if (data.zone) zoneCoordCache.set(cacheKey, data.zone);
    return data.zone ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function buildDemoSubuhWindow(zoneCode: string): SubuhWindowInfo {
  const zoneName = MALAYSIA_ZONES.find((z) => z.code === zoneCode)?.name ?? zoneCode;
  const nowSec = Math.floor(Date.now() / 1000);
  let start = 0;
  try {
    start = Number(sessionStorage.getItem(DEMO_WINDOW_KEY) ?? 0);
  } catch {
    // Ignore storage errors
  }
  if (!start || nowSec > start + SUBUH_CHECKIN_GRACE_SECONDS) {
    start = nowSec;
    try {
      sessionStorage.setItem(DEMO_WINDOW_KEY, String(start));
    } catch {
      // Ignore storage errors
    }
  }
  const closeSec = start + SUBUH_CHECKIN_GRACE_SECONDS;
  const syurukSec = start + 75 * 60;
  const status: SubuhWindowInfo['status'] =
    nowSec < start ? 'before_subuh' : nowSec <= closeSec ? 'in_window' : 'after_syuruk';
  return {
    zone: zoneCode,
    zoneName,
    hijriDate: 'Demo 15 minit',
    subuhTime: formatUnixTime(start),
    syurukTime: formatUnixTime(syurukSec),
    checkInCloseTime: formatUnixTime(closeSec),
    subuhTimestamp: start,
    syurukTimestamp: syurukSec,
    checkInCloseTimestamp: closeSec,
    status,
    countdownText:
      status === 'in_window'
        ? `Demo: ${formatDiff(closeSec - nowSec)} lagi untuk Rekod Subuh`
        : 'Demo window tamat',
    source: 'jakim-live',
  };
}

export async function fetchJakimSubuhWindow(zoneCode = 'WLY01'): Promise<SubuhWindowInfo> {
  if (DEMO_SUBUH_WINDOW) return buildDemoSubuhWindow(zoneCode);

  const zoneMeta = MALAYSIA_ZONES.find((z) => z.code === zoneCode);
  const zoneName = zoneMeta?.name ?? zoneCode;

  try {
    const res = await fetch(`https://api.waktusolat.app/v2/solat/${encodeURIComponent(zoneCode)}`);
    if (!res.ok) throw new Error(`JAKIM API returned ${res.status}`);

    const data = (await res.json()) as {
      zone?: string;
      prayers?: JakimPrayerDay[];
    };

    const todayDate = new Date().getDate();
    const todayPrayer =
      data.prayers?.find((p) => p.day === todayDate) ?? data.prayers?.[0];

    if (!todayPrayer) {
      throw new Error('No prayer data for today');
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const checkInCloseTs = Math.min(todayPrayer.syuruk, todayPrayer.fajr + SUBUH_CHECKIN_GRACE_SECONDS);
    let status: SubuhWindowInfo['status'] = 'before_subuh';
    let countdownText = '';

    if (nowSec < todayPrayer.fajr) {
      status = 'before_subuh';
      countdownText = `${formatDiff(todayPrayer.fajr - nowSec)} lagi`;
    } else if (nowSec <= checkInCloseTs) {
      status = 'in_window';
      countdownText = `${formatDiff(checkInCloseTs - nowSec)} lagi untuk Rekod Subuh`;
    } else {
      status = 'after_syuruk';
      countdownText = 'Tamat tempoh 15 minit selepas azan';
    }

    return {
      zone: data.zone || zoneCode,
      zoneName,
      hijriDate: todayPrayer.hijri || '',
      subuhTime: formatUnixTime(todayPrayer.fajr),
      syurukTime: formatUnixTime(todayPrayer.syuruk),
      checkInCloseTime: formatUnixTime(checkInCloseTs),
      subuhTimestamp: todayPrayer.fajr,
      syurukTimestamp: todayPrayer.syuruk,
      checkInCloseTimestamp: checkInCloseTs,
      status,
      countdownText,
      source: 'jakim-live',
    };
  } catch {
    // Graceful fallback using approximate Malaysian Subuh window
    const now = new Date();
    const subuh = new Date(now);
    subuh.setHours(5, 52, 0, 0);
    const syuruk = new Date(now);
    syuruk.setHours(7, 8, 0, 0);

    const nowSec = Math.floor(now.getTime() / 1000);
    const subuhSec = Math.floor(subuh.getTime() / 1000);
    const syurukSec = Math.floor(syuruk.getTime() / 1000);
    const checkInCloseTs = Math.min(syurukSec, subuhSec + SUBUH_CHECKIN_GRACE_SECONDS);

    let status: SubuhWindowInfo['status'] = 'before_subuh';
    let countdownText = `${formatDiff(subuhSec - nowSec)} lagi`;
    if (nowSec >= subuhSec && nowSec <= checkInCloseTs) {
      status = 'in_window';
      countdownText = `${formatDiff(checkInCloseTs - nowSec)} lagi untuk Rekod Subuh`;
    } else if (nowSec > checkInCloseTs) {
      status = 'after_syuruk';
      countdownText = 'Tamat tempoh 15 minit selepas azan';
    }

    return {
      zone: zoneCode,
      zoneName,
      hijriDate: 'JAKIM Offline Fallback',
      subuhTime: '05:52 AM',
      syurukTime: '07:08 AM',
      checkInCloseTime: formatUnixTime(checkInCloseTs),
      subuhTimestamp: subuhSec,
      syurukTimestamp: syurukSec,
      checkInCloseTimestamp: checkInCloseTs,
      status,
      countdownText,
      source: 'fallback',
    };
  }
}
