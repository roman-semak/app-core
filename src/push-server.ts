/** The server half of Web Push: the VAPID keys and sending to one browser. Needs the `web-push` package. */

import webpush from 'web-push';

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
export function vapidDetails(env: Record<string, string | undefined> = process.env): VapidDetails | null {
  const publicKey = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = env.VAPID_PRIVATE_KEY;
  const subject = env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return null;
  return { subject, publicKey, privateKey };
}

export interface SenderOptions<T extends PushTarget> {
  /** How long the push service keeps an undelivered message. Defaults to a day. */
  ttlSeconds?: number;
  /** Called for a 'failed' or 'gone' send. By default only failures are logged. */
  onError?: (error: unknown, target: T, outcome: 'gone' | 'failed') => void;
}

export function statusOf(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null || !('statusCode' in error)) return undefined;
  const { statusCode } = error as { statusCode: unknown };
  return typeof statusCode === 'number' ? statusCode : undefined;
}

/**
 * A sender bound to these keys. It never throws, so one bad browser does not stop the others. 404 and 410 mean the
 * browser unsubscribed or the endpoint expired.
 */
export function webPushSender<T extends PushTarget = PushTarget>(
  vapid: VapidDetails,
  options: SenderOptions<T> = {}
): SendPush<T> {
  const { ttlSeconds = 24 * 60 * 60 } = options;
  const onError =
    options.onError ??
    ((error: unknown, _target: T, outcome: 'gone' | 'failed') => {
      if (outcome === 'failed') console.error('[push] send failed:', statusOf(error) ?? error);
    });

  return async (target, payload) => {
    try {
      await webpush.sendNotification(
        { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
        payload,
        { vapidDetails: vapid, TTL: ttlSeconds }
      );
      return 'sent';
    } catch (error) {
      const status = statusOf(error);
      const outcome = status === 404 || status === 410 ? 'gone' : 'failed';
      onError(error, target, outcome);
      return outcome;
    }
  };
}
