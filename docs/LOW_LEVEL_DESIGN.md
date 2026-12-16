# IsItBrand Low-Level Design

**Status:** Proposed implementation detail  
**Requirements:** [REQUIREMENTS.md](./REQUIREMENTS.md)  
**System design:** [SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md)

This document turns the approved product direction into implementation-level
contracts. Numeric limits and authentication details below are proposals and
must be confirmed or tuned before production.

## 1. Proposed implementation stack

- Frontend: Next.js App Router with TypeScript.
- Backend: Node.js, Express, and TypeScript; deployed separately from the
  frontend.
- Database: MongoDB.
- Validation: shared JSON/OpenAPI contracts; backend validation is authoritative.
- Local environment: Docker Compose with frontend, backend, and MongoDB.
- Tests: unit tests for services/adapters, API integration tests, and frontend
  interaction tests.

The backend owns authentication, platform checks, saved-item operations, rate
limits, and database access. The frontend calls only the backend API.

## 2. Proposed repository layout

```text
frontend/
  src/
    app/
      (public)/page.tsx
      (auth)/login/page.tsx
      (auth)/register/page.tsx
      (account)/saved/page.tsx
      layout.tsx
    components/
      UsernameSearchForm.tsx
      PlatformSelector.tsx
      PlatformResultCard.tsx
      SaveUsernameDialog.tsx
    lib/
      api-client.ts
      validation.ts
  tests/

backend/
  src/
    app.ts
    server.ts
    config/env.ts
    routes/
      auth.routes.ts
      check.routes.ts
      saved.routes.ts
    middleware/
      authenticate.ts
      csrf.ts
      rate-limit.ts
      validate-request.ts
      error-handler.ts
    modules/
      auth/
      checks/
      saved/
    platform-adapters/
      platform-adapter.ts
      youtube.adapter.ts
      instagram.adapter.ts
      x.adapter.ts
      github.adapter.ts
    database/
      connect.ts
      models/
      repositories/
    shared/
      errors.ts
      schemas.ts
  tests/

infra/
  docker-compose.yml
  frontend.Dockerfile
  backend.Dockerfile
  .env.example
```

This is the target structure, not a requirement to create every file at once.
Platform adapters remain isolated so that a provider can be disabled or
replaced without changing the API contract.

## 3. Shared types and validation

### 3.1 Platform and result types

```ts
type PlatformId = 'youtube' | 'instagram' | 'x' | 'github';

type CheckStatus =
  | 'taken'
  | 'likely_available'
  | 'unknown'
  | 'invalid_format';

interface PlatformCheckResult {
  platform: PlatformId;
  status: CheckStatus;
  checkedAt: string | null;
  profileUrl: string;
  message: string;
}
```

`checkedAt` is an ISO-8601 UTC timestamp when the adapter made a check. It is
`null` for `invalid_format`. `profileUrl` must be generated from the platform's
fixed configuration, never accepted from a request.

### 3.2 Input validation

- Trim surrounding whitespace and allow at most one leading `@`.
- Require a username of 1-39 Unicode letters, numbers, dots, underscores, or
  hyphens at the common API boundary.
- Apply platform-specific validation in each adapter. A username may be valid
  for one selected platform and `invalid_format` for another.
- Accept 1-4 unique platform IDs from the fixed allowlist only.
- Reject unknown fields where practical and cap JSON request size at 8 KB.
- Never accept a URL, provider hostname, or arbitrary request options from the
  caller.

These are proposed common limits. Platform-specific published rules take
precedence and should be verified before an adapter is enabled.

## 4. Platform adapter contract

```ts
interface PlatformAdapter {
  readonly id: PlatformId;
  validateUsername(username: string): boolean;
  buildProfileUrl(username: string): string;
  check(username: string, signal: AbortSignal): Promise<PlatformCheckResult>;
}
```

### Adapter behavior

1. Validate the username for that provider.
2. Return `invalid_format` without making a network request if invalid.
3. Use only a fixed, reviewed provider endpoint or permitted public page.
4. Apply an independent timeout (proposed: 5 seconds).
5. Map clear evidence of a public profile to `taken`.
6. Map an explicit not-found response to `likely_available`.
7. Map blocks, rate limits, malformed responses, timeouts, and ambiguous pages
   to `unknown`.
8. Do not retry CAPTCHA, access-denied, or rate-limit responses.

The check service invokes selected adapters concurrently and returns partial
results if one provider fails. No adapter may claim availability solely because
a request failed.

## 5. API contracts

All API routes use JSON and are versioned under `/api/v1`. The backend returns
the same error envelope for expected failures:

```json
{
  "error": {
    "code": "INVALID_REQUEST",
    "message": "Select at least one platform.",
    "requestId": "server-generated-id"
  }
}
```

Messages must not include secrets, stack traces, or sensitive account details.

### 5.1 Check username

`POST /api/v1/check` — guest and authenticated access; rate-limited.

Request:

```json
{
  "username": "@sample_name",
  "platforms": ["youtube", "github"]
}
```

Response `200`:

```json
{
  "username": "sample_name",
  "results": [
    {
      "platform": "youtube",
      "status": "unknown",
      "checkedAt": "2026-12-16T12:00:00.000Z",
      "profileUrl": "https://www.youtube.com/@sample_name",
      "message": "The platform did not provide enough information to verify this username."
    },
    {
      "platform": "github",
      "status": "taken",
      "checkedAt": "2026-12-16T12:00:00.000Z",
      "profileUrl": "https://github.com/sample_name",
      "message": "A public profile appears to exist."
    }
  ]
}
```

Expected errors: `400` invalid input/platform, `413` oversized request,
`429` rate limit exceeded, `500` unexpected internal failure.

### 5.2 Authentication

- `POST /api/v1/auth/register` — validate email/password, create user, start
  session; returns `201`.
- `POST /api/v1/auth/login` — verify credentials, rotate/create session; returns
  `200`.
- `POST /api/v1/auth/logout` — revoke current session and clear cookie.
- `GET /api/v1/auth/me` — return the authenticated user's public account
  summary.
- `DELETE /api/v1/account` — delete the account, sessions, and saved records.

Email/password is the proposed first method, but remains a product decision.
If selected, use a maintained Argon2id implementation, generic login errors,
login rate limits, and a documented password reset/email verification flow.
Account deletion requires an authenticated confirmation and a MongoDB
transaction covering the user, sessions, and saved records. Configure MongoDB
as a replica set in local Docker Compose so deletion behavior matches production.

### 5.3 Saved usernames

- `GET /api/v1/saved?cursor=<opaque>&limit=<n>` — list the current user's items;
  default limit 20, maximum 50.
- `POST /api/v1/saved` — create an item from `{ "username", "platforms",
  "collection", "tags" }`.
- `PATCH /api/v1/saved/:id` — update only `collection` and `tags`.
- `POST /api/v1/saved/:id/recheck` — rerun the selected platform checks.
- `DELETE /api/v1/saved/:id` — delete an item owned by the current user.
- `GET /api/v1/saved/export` — export only the current user's saved records.

The client must not submit trusted result statuses or profile URLs when saving.
The backend can attach a fresh short-lived cached result if available; otherwise
the saved record starts without a result snapshot and can be rechecked.

For every operation, query by both the authenticated `userId` and item ID.
Return `404` for another user's item rather than revealing that it exists.

## 6. MongoDB document design

### 6.1 `users`

```json
{
  "_id": "ObjectId",
  "emailNormalized": "person@example.com",
  "passwordHash": "argon2id-hash",
  "emailVerifiedAt": null,
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

Indexes:

- Unique: `{ emailNormalized: 1 }`

Do not store raw passwords or session tokens.

### 6.2 `sessions`

```json
{
  "_id": "ObjectId",
  "userId": "ObjectId",
  "tokenHash": "sha256-of-random-session-token",
  "createdAt": "Date",
  "expiresAt": "Date",
  "lastSeenAt": "Date"
}
```

Indexes:

- Unique: `{ tokenHash: 1 }`
- TTL: `{ expiresAt: 1 }`
- Lookup: `{ userId: 1 }`

The browser receives only the random session token in an `HttpOnly`, `Secure`,
`SameSite=Lax` cookie. Store only its hash in MongoDB. Cookie and CSRF details
must be verified against the chosen frontend/backend origins.

### 6.3 `saved_usernames`

```json
{
  "_id": "ObjectId",
  "userId": "ObjectId",
  "username": "Sample_Name",
  "usernameNormalized": "sample_name",
  "platforms": ["youtube", "github"],
  "collection": "Ideas",
  "tags": ["launch"],
  "results": [],
  "lastCheckedAt": null,
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

Each result snapshot contains only `platform`, `status`, `checkedAt`,
`profileUrl`, and a short `message`.

Indexes:

- Unique: `{ userId: 1, usernameNormalized: 1 }` (one saved item per username
  per account).
- List ordering: `{ userId: 1, updatedAt: -1 }`.
- Optional collection filtering: `{ userId: 1, collection: 1, updatedAt: -1 }`.

All indexes should be created by an explicit startup/migration step, not
silently on every request.

## 7. Authentication and request security

Proposed browser session flow:

1. On successful login, generate a cryptographically random session token.
2. Store only its hash with the user ID and expiry.
3. Set the raw token as an `HttpOnly`, `Secure`, `SameSite=Lax` cookie.
4. Resolve the cookie to a session in authentication middleware.
5. Rotate the session after login and revoke it on logout/password change.
6. Require CSRF protection for state-changing cookie-authenticated requests.

Additional backend controls:

- Exact CORS allowlist for the frontend origin; credentials enabled only for
  that origin.
- Per-IP limits for guest checks and auth attempts; per-user limits for saved
  item rechecks. Thresholds remain configurable and must be tuned before launch.
- A bounded number of provider calls per request; no aggressive retries.
- Maximum request body and username lengths.
- Security headers and production HTTPS.
- Request IDs for diagnostics; do not log passwords, tokens, or anonymous
  search histories.

## 8. Cache and rate-limit behavior

- Cache key: `platformId + normalizedUsername`.
- Proposed in-process cache TTL: 120 seconds, with a fixed maximum entry count.
- Cache only clear `taken` and `likely_available` results; do not cache
  `unknown` or `invalid_format`.
- Cache is ephemeral and is not user search history.
- Provider timeout and rate-limit settings are configurable.
- An in-process rate limiter is acceptable only for a single backend instance.
  Multi-instance production requires a shared limiter or edge-level enforcement.

## 9. Frontend behavior

- Debounce username input before calling `POST /api/v1/check`; proposed delay:
  500 ms after input stops.
- Cancel stale requests when the username or selected platforms change.
- Display loading, per-platform status, last-check time, and explanatory text.
- Do not display `unknown` as available.
- Show the Save action beside results; if unauthenticated, preserve the current
  username and continue to sign-in/register.
- Render user-supplied values as text, never as HTML.
- Public pages receive metadata and can be rendered statically/server-side.
  Account and saved-list pages are private and marked `noindex`.

## 10. Docker configuration

Docker Compose services:

- `frontend`: Next.js app; depends on the API URL, not a database connection.
- `backend`: Express API; connects to MongoDB over the private Compose network.
- `mongodb`: persistent named volume; no public database port in production.

Configuration variables are documented in `.env.example`, with no real values:

- `FRONTEND_ORIGIN`
- `API_BASE_URL`
- `MONGODB_URI`
- `SESSION_COOKIE_NAME`
- `SESSION_TTL_SECONDS`
- `PORT`

Local-only secrets belong in an ignored `.env` file. Production secrets must be
provided by the deployment platform. Containers should run as non-root users
with health checks and pinned base-image versions.

## 11. Error handling

- Validation errors return `400` with a stable error code.
- Authentication failures return `401`; authorization failures do not disclose
  whether another user's resource exists.
- Rate limits return `429` and may include `Retry-After`.
- Provider-specific failures return a normal check response with that platform
  set to `unknown`; other platform results are preserved.
- Unexpected server failures return a generic `500` and a request ID. Detailed
  diagnostics stay in server logs without secrets.

## 12. Test plan

- **Unit:** username normalization; per-platform format validation; adapter
  mapping for taken, missing, blocked, malformed, and timeout responses.
- **Service:** parallel checks, partial provider failure, cache expiry, and
  concurrency limits.
- **API:** invalid platform rejection, request-size limits, rate-limit response,
  guest check access, and consistent error envelopes.
- **Authentication:** registration/login/logout, cookie flags, session expiry,
  CSRF rejection, and password reset/verification flows if enabled.
- **Authorization:** user A cannot list, update, recheck, export, or delete user
  B's saved records.
- **Database:** unique indexes, pagination, account deletion, and saved-record
  cleanup.
- **Frontend:** guest search, stale request cancellation, save prompts, empty
  states, and accessible status announcements.
- **Container integration:** Compose startup, MongoDB persistence across
  restarts, health checks, and no public MongoDB exposure.

## 13. Decisions required before implementation

- Confirm TypeScript and Express as the implementation choices.
- Choose email/password versus an identity provider; confirm email verification
  and password reset requirements.
- Verify the permitted lookup method and accuracy for each platform.
- Set anonymous/account rate limits and cache TTL based on expected usage.
- Confirm production frontend/API origins, hosting, and MongoDB deployment.
