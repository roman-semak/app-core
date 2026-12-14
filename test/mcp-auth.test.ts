import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  authorizationServerMetadataResponse,
  authorizationServerMetadataUrl,
  grantFromClaims,
  parseBearer,
  protectedResourceMetadata,
  protectedResourceResponse,
  unauthorizedChallenge,
  verifyGrant,
  type TokenVerifier,
} from '../src/mcp-auth';

const options = {
  appUrl: 'https://app.test/',
  supabaseUrl: 'https://db.test/',
  resourceName: 'App',
  documentationPath: '/profile',
};

afterEach(() => vi.unstubAllGlobals());

describe('parseBearer', () => {
  it('takes the token from a bearer header, whatever the case of the scheme', () => {
    expect(parseBearer('Bearer abc.def.ghi')).toBe('abc.def.ghi');
    expect(parseBearer('bearer abc')).toBe('abc');
  });

  it('refuses anything else', () => {
    for (const bad of [null, undefined, '', 'Bearer', 'Bearer ', 'Basic abc', 'Bearer a b']) {
      expect(parseBearer(bad), String(bad)).toBeNull();
    }
  });
});

describe('discovery', () => {
  it('names the MCP endpoint as the resource and Supabase Auth as its server', async () => {
    const response = protectedResourceResponse(protectedResourceMetadata(options));
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(await response.json()).toEqual({
      resource: 'https://app.test/api/mcp',
      authorization_servers: ['https://db.test/auth/v1'],
      bearer_methods_supported: ['header'],
      resource_name: 'App',
      resource_documentation: 'https://app.test/profile',
    });
  });

  it('points the 401 at the metadata on the app origin', () => {
    expect(unauthorizedChallenge(options.appUrl)).toBe(
      'Bearer resource_metadata="https://app.test/.well-known/oauth-protected-resource"'
    );
  });

  it('mirrors Supabase metadata without caching it', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ issuer: 'db' }));
    vi.stubGlobal('fetch', fetch);
    const response = await authorizationServerMetadataResponse(options.supabaseUrl);
    expect(fetch).toHaveBeenCalledWith(authorizationServerMetadataUrl(options.supabaseUrl), { cache: 'no-store' });
    expect(fetch.mock.calls[0]?.[0]).toBe('https://db.test/.well-known/oauth-authorization-server/auth/v1');
    expect(await response.json()).toEqual({ issuer: 'db' });
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });

  it('answers 502 when Supabase does not serve it', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await authorizationServerMetadataResponse(options.supabaseUrl)).status).toBe(502);
  });
});

describe('grantFromClaims', () => {
  it('turns an OAuth access token into its user and client', () => {
    expect(grantFromClaims({ sub: 'u', client_id: 'c' })).toEqual({ userId: 'u', clientId: 'c' });
  });

  it('refuses a web session token and claims without a user', () => {
    for (const claims of [{ sub: 'u' }, { sub: 'u', client_id: '' }, { client_id: 'c' }, null]) {
      expect(grantFromClaims(claims)).toBeNull();
    }
  });
});

describe('verifyGrant', () => {
  const claims = { sub: 'u', client_id: 'c' };
  const verifier = (over: Partial<TokenVerifier> = {}): TokenVerifier => ({
    getClaims: async () => ({ data: { claims }, error: null }),
    getUser: async () => ({ error: null }),
    ...over,
  });

  it('gives the caller of a live grant', async () => {
    expect(await verifyGrant(verifier(), 't')).toEqual({ userId: 'u', clientId: 'c' });
  });

  it('refuses a token that does not verify', async () => {
    const bad = [
      verifier({ getClaims: async () => ({ data: null, error: new Error('expired') }) }),
      verifier({ getClaims: async () => Promise.reject(new Error('not a JWT')) }),
      verifier({ getClaims: async () => ({ data: null, error: null }) }),
    ];
    for (const auth of bad) expect(await verifyGrant(auth, 't')).toBeNull();
  });

  it('refuses a revoked grant whose signature still verifies', async () => {
    const auth = verifier({ getUser: async () => ({ error: { status: 403 } }) });
    expect(await verifyGrant(auth, 't')).toBeNull();
  });

  it('does not ask the auth server about a session token', async () => {
    const getUser = vi.fn();
    const auth = verifier({ getClaims: async () => ({ data: { claims: { sub: 'u' } }, error: null }), getUser });
    expect(await verifyGrant(auth, 't')).toBeNull();
    expect(getUser).not.toHaveBeenCalled();
  });

  it('throws when the auth server cannot answer', async () => {
    for (const error of [{ status: 500 }, {}]) {
      await expect(verifyGrant(verifier({ getUser: async () => ({ error }) }), 't')).rejects.toBe(error);
    }
  });
});
