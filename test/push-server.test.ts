import { afterEach, describe, expect, it, vi } from 'vitest';
import webpush from 'web-push';
import { vapidDetails, webPushSender } from '../src/push-server';

const vapid = { subject: 'mailto:a@app.test', publicKey: 'public', privateKey: 'private' };
const target = { id: 'd1', endpoint: 'https://push.test/1', p256dh: 'k', auth: 'a' };
const send = vi.spyOn(webpush, 'sendNotification');

afterEach(() => vi.resetAllMocks());

const refuse = (statusCode?: number) => send.mockRejectedValue(Object.assign(new Error('refused'), { statusCode }));

describe('vapidDetails', () => {
  const env = { NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'public', VAPID_PRIVATE_KEY: 'private', VAPID_SUBJECT: 'mailto:a@app.test' };

  it('reads the three variables', () => {
    expect(vapidDetails(env)).toEqual(vapid);
  });

  it('is null when any of them is missing', () => {
    for (const name of Object.keys(env)) expect(vapidDetails({ ...env, [name]: '' }), name).toBeNull();
  });
});

describe('webPushSender', () => {
  it('sends the payload with the keys and a day to live', async () => {
    send.mockResolvedValue({ statusCode: 201, body: '', headers: {} });
    expect(await webPushSender(vapid)(target, 'hello')).toBe('sent');
    expect(send).toHaveBeenCalledWith(
      { endpoint: target.endpoint, keys: { p256dh: 'k', auth: 'a' } },
      'hello',
      { vapidDetails: vapid, TTL: 86400 }
    );
  });

  it('calls a dead endpoint gone, without logging it', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const status of [404, 410]) {
      refuse(status);
      expect(await webPushSender(vapid)(target, 'x')).toBe('gone');
    }
    expect(log).not.toHaveBeenCalled();
  });

  it('logs any other failure and does not throw', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    refuse(500);
    expect(await webPushSender(vapid)(target, 'x')).toBe('failed');
    expect(log).toHaveBeenCalledWith('[push] send failed:', 500);
  });

  it('hands the error and the target to onError instead', async () => {
    const onError = vi.fn();
    refuse(410);
    await webPushSender<typeof target>(vapid, { onError })(target, 'x');
    expect(onError).toHaveBeenCalledWith(expect.any(Error), target, 'gone');
  });
});
