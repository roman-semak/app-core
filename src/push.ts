/**
 * The browser half of Web Push: what this browser can do, and subscribing it. No server imports, so it is safe in a
 * client bundle and in a service worker.
 */

export type PushSupport =
  /** Push works here. */
  | 'ok'
  /** iOS gives Web Push only to an app opened from the Home Screen. */
  | 'needs-install'
  | 'unsupported';

export interface PushFacts {
  hasServiceWorker: boolean;
  hasPushManager: boolean;
  hasNotification: boolean;
  isIos: boolean;
  /** Opened from the Home Screen rather than in a browser tab. */
  isStandalone: boolean;
}

/** Decided from plain facts, which the caller reads from the browser, so that the rules can be tested. */
export function pushSupport(facts: PushFacts): PushSupport {
  // Safari in a tab hides PushManager altogether, so this comes before the feature check.
  if (facts.isIos && !facts.isStandalone) return 'needs-install';
  if (!facts.hasServiceWorker || !facts.hasPushManager || !facts.hasNotification) return 'unsupported';
  return 'ok';
}

/** The VAPID public key is URL-safe base64; `pushManager.subscribe` wants the raw bytes. */
export function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/**
 * This browser's subscription, made if there is none yet. Ask for the notification permission first: browsers accept
 * that request only as the first thing in a tap.
 */
export async function subscribePush(pushManager: PushManager, vapidPublicKey: string): Promise<PushSubscription> {
  return (
    (await pushManager.getSubscription()) ??
    (await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) }))
  );
}
