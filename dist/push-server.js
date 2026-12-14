/** The server half of Web Push: the VAPID keys and sending to one browser. Needs the `web-push` package. */
import webpush from 'web-push';
/**
 * The VAPID keys, or null when this deployment has none. Generate them with `npx web-push generate-vapid-keys`; the
 * public half is also read by the browser.
 */
export function vapidDetails(env = process.env) {
    const publicKey = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const privateKey = env.VAPID_PRIVATE_KEY;
    const subject = env.VAPID_SUBJECT;
    if (!publicKey || !privateKey || !subject)
        return null;
    return { subject, publicKey, privateKey };
}
export function statusOf(error) {
    if (typeof error !== 'object' || error === null || !('statusCode' in error))
        return undefined;
    const { statusCode } = error;
    return typeof statusCode === 'number' ? statusCode : undefined;
}
/**
 * A sender bound to these keys. It never throws, so one bad browser does not stop the others. 404 and 410 mean the
 * browser unsubscribed or the endpoint expired.
 */
export function webPushSender(vapid, options = {}) {
    const { ttlSeconds = 24 * 60 * 60 } = options;
    const onError = options.onError ??
        ((error, _target, outcome) => {
            if (outcome === 'failed')
                console.error('[push] send failed:', statusOf(error) ?? error);
        });
    return async (target, payload) => {
        try {
            await webpush.sendNotification({ endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } }, payload, { vapidDetails: vapid, TTL: ttlSeconds });
            return 'sent';
        }
        catch (error) {
            const status = statusOf(error);
            const outcome = status === 404 || status === 410 ? 'gone' : 'failed';
            onError(error, target, outcome);
            return outcome;
        }
    };
}
//# sourceMappingURL=push-server.js.map