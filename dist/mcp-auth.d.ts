/**
 * The resource-server half of MCP over OAuth, for an app that leaves issuing tokens to Supabase Auth's OAuth 2.1
 * server: the metadata that points a client there, the 401 that points it at the metadata, and the rule that turns
 * a token into a caller. The app renders its own consent page and decides what a caller may do.
 *
 * No framework or SDK imports: routes get web `Response` objects, and the Supabase client is passed in.
 */
export declare const MCP_PATH = "/api/mcp";
export declare const PROTECTED_RESOURCE_PATH = "/.well-known/oauth-protected-resource";
export declare function parseBearer(header: string | null | undefined): string | null;
export declare function mcpResourceUrl(appUrl: string): string;
export declare function authorizationServerUrl(supabaseUrl: string): string;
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
export declare function protectedResourceMetadata(options: ProtectedResourceOptions): ProtectedResourceMetadata;
/** Open to any origin: browser-based clients (the MCP inspector, web chats) read it directly. */
export declare function protectedResourceResponse(metadata: ProtectedResourceMetadata): Response;
/**
 * Where a client on the older MCP auth spec, which looks for the authorization server's metadata on the resource's
 * own origin, is sent.
 */
export declare function authorizationServerMetadataUrl(supabaseUrl: string): string;
/**
 * Supabase's metadata, mirrored on the app's origin for those clients. Proxied rather than redirected, as not every
 * client follows a cross-origin redirect here. Never cached: a switch flipped in the Supabase dashboard (dynamic
 * registration, notably) has to show up at once.
 */
export declare function authorizationServerMetadataResponse(supabaseUrl: string): Promise<Response>;
export declare function unauthorizedChallenge(appUrl: string): string;
export interface McpGrant {
    userId: string;
    clientId: string;
}
/**
 * Verified claims → the caller. `client_id` is what separates a token issued to an OAuth client from an ordinary web
 * session JWT: a session lifted out of a browser is not a grant the user consented to.
 */
export declare function grantFromClaims(claims: Record<string, unknown> | null | undefined): McpGrant | null;
/** The two calls of `supabase.auth` that verification needs. */
export interface TokenVerifier {
    getClaims(token: string): Promise<{
        data: {
            claims?: unknown;
        } | null;
        error: unknown;
    }>;
    getUser(token: string): Promise<{
        error: {
            status?: number;
        } | null;
    }>;
}
/**
 * The caller behind an access token, or null when the token is no good and the answer is a 401.
 * Throws when the auth server cannot be asked, which is the app's 500 and not the user's fault.
 */
export declare function verifyGrant(auth: TokenVerifier, token: string): Promise<McpGrant | null>;
