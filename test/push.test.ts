import { describe, expect, it, vi } from 'vitest';
import { pushSupport, subscribePush, urlBase64ToUint8Array } from '../src/push';

const capable = { hasServiceWorker: true, hasPushManager: true, hasNotification: true, isIos: false, isStandalone: false };

describe('pushSupport', () => {
  it('works where the browser has the APIs', () => {
    expect(pushSupport(capable)).toBe('ok');
  });

  it('asks iOS to install first, even though Safari hides the APIs in a tab', () => {
    expect(pushSupport({ ...capable, isIos: true, hasPushManager: false, hasNotification: false })).toBe('needs-install');
    expect(pushSupport({ ...capable, isIos: true, isStandalone: true })).toBe('ok');
  });

  it('is unsupported without any one of the APIs', () => {
    for (const missing of ['hasServiceWorker', 'hasPushManager', 'hasNotification'] as const) {
      expect(pushSupport({ ...capable, [missing]: false }), missing).toBe('unsupported');
    }
  });
});

describe('urlBase64ToUint8Array', () => {
  it('decodes URL-safe base64 without padding', () => {
    expect([...urlBase64ToUint8Array('-_8')]).toEqual([0xfb, 0xff]);
    expect([...urlBase64ToUint8Array('aGk')]).toEqual([0x68, 0x69]);
  });
});

describe('subscribePush', () => {
  const manager = (existing: unknown) => {
    const subscribe = vi.fn(async () => 'new');
    return { subscribe, pushManager: { getSubscription: async () => existing, subscribe } as unknown as PushManager };
  };

  it('keeps the subscription the browser already has', async () => {
    const { pushManager, subscribe } = manager('old');
    expect(await subscribePush(pushManager, 'aGk')).toBe('old');
    expect(subscribe).not.toHaveBeenCalled();
  });

  it('subscribes with the key bytes otherwise', async () => {
    const { pushManager, subscribe } = manager(null);
    expect(await subscribePush(pushManager, 'aGk')).toBe('new');
    expect(subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: new Uint8Array([0x68, 0x69]) });
  });
});
