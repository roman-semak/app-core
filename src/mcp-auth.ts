/**
 * The resource-server half of MCP over OAuth, for an app that leaves issuing tokens to Supabase Auth's OAuth 2.1
 * server: the metadata that points a client there, the 401 that points it at the metadata, and the rule that turns
 * a token into a caller. The app renders its own consent page and decides what a caller may do.
 *
 * No framework or SDK imports: routes get web `Response` objects, and the Supabase client is passed in.
 */

export const MCP_PATH = '/api/mcp';
export const PROTECTED_RESOURCE_PATH = '/.well-known/oauth-protected-resource';

const trimOrigin = (url: string): string => url.replace(/\/+$/, '');

export function parseBearer(header: string | null | undefined): string | null {
  return header?.match(/^Bearer\s+(\S+)\s*$/i)?.[1] ?? null;
}

export function mcpResourceUrl(appUrl: string): string {
  return `${trimOrigin(appUrl)}${MCP_PATH}`;
}

export function authorizationServerUrl(supabaseUrl: string): string {
  return `${trimOrigin(supabaseUrl)}/auth/v1`;
}

export interface ProtectedResourceOptions {
  appUrl: string;
  supabaseUrl: string;
  resourceName: string;
  /** Path on the app's origin that tells a person how to connect an assistant. */
  documentationPath: string;
}

export interface ProtectedResourceMetadata {
  resource: string;
  authorization_servers: string[];
  bearer_methods_supported: string[];
  resource_name: string;
  resource_documentation: string;
}

/** RFC 9728 metadata. `authorization_servers` is where the client registers and signs in. */
export function protectedResourceMetadata(options: ProtectedResourceOptions): ProtectedResourceMetadata {
  return {
    resource: mcpResourceUrl(options.appUrl),
    authorization_servers: [authorizationServerUrl(options.supabaseUrl)],
    bearer_methods_supported: ['header'],
    resource_name: options.resourceName,
    resource_documentation: `${trimOrigin(options.appUrl)}${options.documentationPath}`,
  };
}

/** Open to any origin: browser-based clients (the MCP inspector, web chats) read it directly. */
export function protectedResourceResponse(metadata: ProtectedResourceMetadata): Response {
  return Response.json(metadata, {
    headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=3600' },
  });
}

/**
 * Where a client on the older MCP auth spec, which looks for the authorization server's metadata on the resource's
 * own origin, is sent.
 */
export function authorizationServerMetadataUrl(supabaseUrl: string): string {
  return `${trimOrigin(supabaseUrl)}/.well-known/oauth-authorization-server/auth/v1`;
}

/**
 * Supabase's metadata, mirrored on the app's origin for those clients. Proxied rather than redirected, as not every
 * client follows a cross-origin redirect here. Never cached: a switch flipped in the Supabase dashboard (dynamic
 * registration, notably) has to show up at once.
 */
export async function authorizationServerMetadataResponse(supabaseUrl: string): Promise<Response> {
  const upstream = await fetch(authorizationServerMetadataUrl(supabaseUrl), { cache: 'no-store' });
  if (!upstream.ok) {
    console.error('[mcp] authorization server metadata unavailable', upstream.status);
    return Response.json({ error: 'Authorization server metadata unavailable.' }, { status: 502 });
  }
  return Response.json(await upstream.json(), { headers: { 'Access-Control-Allow-Origin': '*' } });
}

export function unauthorizedChallenge(appUrl: string): string {
  return `Bearer resource_metadata="${trimOrigin(appUrl)}${PROTECTED_RESOURCE_PATH}"`;
}

export interface McpGrant {
  userId: string;
  clientId: string;
}

/**
 * Verified claims → the caller. `client_id` is what separates a token issued to an OAuth client from an ordinary web
 * session JWT: a session lifted out of a browser is not a grant the user consented to.
 */
export function grantFromClaims(claims: Record<string, unknown> | null | undefined): McpGrant | null {
  const userId = claims?.sub;
  const clientId = claims?.client_id;
  if (typeof userId !== 'string' || !userId) return null;
  if (typeof clientId !== 'string' || !clientId) return null;
  return { userId, clientId };
}

/** The two calls of `supabase.auth` that verification needs. */
export interface TokenVerifier {
  getClaims(token: string): Promise<{ data: { claims?: unknown } | null; error: unknown }>;
  getUser(token: string): Promise<{ error: { status?: number } | null }>;
}

/**
 * The caller behind an access token, or null when the token is no good and the answer is a 401.
 * Throws when the auth server cannot be asked, which is the app's 500 and not the user's fault.
 */
export async function verifyGrant(auth: TokenVerifier, token: string): Promise<McpGrant | null> {
  // getClaims throws on a token that is not a JWT at all, and that is a 401 like any other bad token.
  const result = await auth.getClaims(token).catch(() => null);
  if (!result || result.error) return null;
  const grant = grantFromClaims(result.data?.claims as Record<string, unknown> | undefined);
  if (!grant) return null;

  // The signature alone outlives a revoked grant until the token expires; disconnecting has to work at once.
  const { error } = await auth.getUser(token);
  if (!error) return grant;
  if (!error.status || error.status >= 500) throw error;
  return null;
}
