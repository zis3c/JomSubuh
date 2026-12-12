import {
  fetchPushPublicKey,
  registerPushSubscription,
  removePushSubscription,
} from '@/services/apiClient';
import { isIosDevice, isStandalonePwa } from '@/utils/pwa';

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

export async function enableSubuhPush(
  coords: { latitude: number; longitude: number } | null,
  lang: 'ms' | 'en'
): Promise<void> {
  if (!coords) {
    throw new Error(
      lang === 'ms'
        ? 'Lokasi diperlukan untuk peringatan Subuh. Muat semula lokasi dahulu.'
        : 'Location is required for Subuh reminders. Refresh your location first.'
    );
  }
  if (
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    typeof Notification === 'undefined'
  ) {
    throw new Error(
      lang === 'ms'
        ? 'Peranti atau pelayar ini tidak menyokong notifikasi latar belakang.'
        : 'This device or browser does not support background notifications.'
    );
  }
  if (isIosDevice() && !isStandalonePwa()) {
    throw new Error(
      lang === 'ms'
        ? 'Di iPhone, tambah JomSubuh ke Home Screen dahulu untuk peringatan Subuh.'
        : 'On iPhone, add JomSubuh to your Home Screen first to get Subuh reminders.'
    );
  }

  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error(
      lang === 'ms'
        ? 'Kebenaran notifikasi ditolak. Benarkan dalam tetapan peranti.'
        : 'Notification permission was denied. Allow it in your device settings.'
    );
  }

  const publicKey = await fetchPushPublicKey();
  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
    });
  }

  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) {
    throw new Error(
      lang === 'ms'
        ? 'Langganan notifikasi tidak lengkap. Cuba lagi.'
        : 'Notification subscription is incomplete. Try again.'
    );
  }

  await registerPushSubscription({
    endpoint: json.endpoint,
    keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
    latitude: coords.latitude,
    longitude: coords.longitude,
  });
}

export async function disableSubuhPush(): Promise<void> {
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return;
    await removePushSubscription(subscription.endpoint).catch(() => undefined);
    await subscription.unsubscribe();
  } catch {
    // Best effort; the server drops dead subscriptions on its next send.
  }
}

export async function hasActivePushSubscription(): Promise<boolean | null> {
  if (
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    typeof Notification === 'undefined' ||
    Notification.permission !== 'granted'
  ) {
    return false;
  }
  try {
    const registration = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 5000)),
    ]);
    if (!registration) return null;
    return Boolean(await registration.pushManager.getSubscription());
  } catch {
    return null;
  }
}
