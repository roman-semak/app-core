# app-core

Code shared by my web apps.

## Modules

### `@roman-semak/app-core/mcp-auth`

The OAuth resource-server side of an MCP endpoint whose tokens are issued by Supabase Auth's OAuth 2.1 server.

| Export | Use |
|---|---|
| `protectedResourceMetadata`, `protectedResourceResponse` | `GET /.well-known/oauth-protected-resource` |
| `authorizationServerMetadataResponse` | `GET /.well-known/oauth-authorization-server` |
| `parseBearer`, `verifyGrant`, `unauthorizedChallenge` | authentication in `/api/mcp` |
| `grantFromClaims` | claims → `{ userId, clientId }`, used by `verifyGrant` |

```ts
const token = parseBearer(request.headers.get('authorization'));
const grant = token ? await verifyGrant(supabase.auth, token) : null;
if (!grant) {
  return new Response(null, { status: 401, headers: { 'WWW-Authenticate': unauthorizedChallenge(appUrl) } });
}
```

`verifyGrant` asks the auth server on every request, so that a disconnected assistant loses access at once. It
returns `null` for a bad token and throws when the auth server cannot answer.

The app keeps the consent page, the tools, rate limiting and its own rules about who may connect.

### `@roman-semak/app-core/push` (browser, service worker)

| Export | Use |
|---|---|
| `pushSupport` | whether this browser can receive push, or must be installed first (iOS) |
| `subscribePush` | this browser's subscription, made if there is none |
| `urlBase64ToUint8Array` | the VAPID public key as bytes |

### `@roman-semak/app-core/push-server`

`vapidDetails()` reads `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT`;
`webPushSender(vapid)` returns a sender that answers `'sent'`, `'gone'` (delete the row) or `'failed'` and never
throws. The app installs `web-push` itself (an optional peer dependency).

Where subscriptions are stored, who may subscribe, what is sent and the service worker stay in the app.

## Using it from an app

```sh
pnpm add github:roman-semak/app-core#v0.2.0
```

## Development

`pnpm install`, then `pnpm test`, `pnpm typecheck`, `pnpm build`.

## Releasing

`dist/` is committed, so that installing from a git tag runs no build. After a change in `src/`: `pnpm build`,
raise `version` in `package.json`, commit, then tag `v<version>` and push the tag. CI fails when `dist/` is stale.
