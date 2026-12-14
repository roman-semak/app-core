/** The server half of Web Push: the VAPID keys and sending to one browser. Needs the `web-push` package. */
export interface PushTarget {
    endpoint: string;
    p256dh: string;
    auth: string;
}
/** What became of one send: delivered, the endpoint is dead and should be deleted, or a failure. */
export type PushOutcome = 'sent' | 'gone' | 'failed';
export type SendPush<T extends PushTarget = PushTarget> = (target: T, payload: string) => Promise<PushOutcome>;
export interface VapidDetails {
    subject: string;
    publicKey: string;
    privateKey: string;
}
/**
 * The VAPID keys, or null when this deployment has none. Generate them with `npx web-push generate-vapid-keys`; the
 * public half is also read by the browser.
 */
export declare function vapidDetails(env?: Record<string, string | undefined>): VapidDetails | null;
export interface SenderOptions<T extends PushTarget> {
    /** How long the push service keeps an undelivered message. Defaults to a day. */
    ttlSeconds?: number;
    /** Called for a 'failed' or 'gone' send. By default only failures are logged. */
    onError?: (error: unknown, target: T, outcome: 'gone' | 'failed') => void;
}
export declare function statusOf(error: unknown): number | undefined;
/**
 * A sender bound to these keys. It never throws, so one bad browser does not stop the others. 404 and 410 mean the
 * browser unsubscribed or the endpoint expired.
 */
export declare function webPushSender<T extends PushTarget = PushTarget>(vapid: VapidDetails, options?: SenderOptions<T>): SendPush<T>;
