/**
 * The browser half of Web Push: what this browser can do, and subscribing it. No server imports, so it is safe in a
 * client bundle and in a service worker.
 */
export type PushSupport = 
/** Push works here. */
'ok'
/** iOS gives Web Push only to an app opened from the Home Screen. */
 | 'needs-install' | 'unsupported';
export interface PushFacts {
    hasServiceWorker: boolean;
    hasPushManager: boolean;
    hasNotification: boolean;
    isIos: boolean;
    /** Opened from the Home Screen rather than in a browser tab. */
    isStandalone: boolean;
}
/** Decided from plain facts, which the caller reads from the browser, so that the rules can be tested. */
export declare function pushSupport(facts: PushFacts): PushSupport;
/** The VAPID public key is URL-safe base64; `pushManager.subscribe` wants the raw bytes. */
export declare function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer>;
/**
 * This browser's subscription, made if there is none yet. Ask for the notification permission first: browsers accept
 * that request only as the first thing in a tap.
 */
export declare function subscribePush(pushManager: PushManager, vapidPublicKey: string): Promise<PushSubscription>;
