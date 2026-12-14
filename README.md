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

## Using it from an app

```sh
pnpm add github:roman-semak/app-core#v0.1.0
```

## Development

`pnpm install`, then `pnpm test`, `pnpm typecheck`, `pnpm build`.

## Releasing

`dist/` is committed, so that installing from a git tag runs no build. After a change in `src/`: `pnpm build`,
raise `version` in `package.json`, commit, then tag `v<version>` and push the tag. CI fails when `dist/` is stale.
