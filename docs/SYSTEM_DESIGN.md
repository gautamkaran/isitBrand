# IsItBrand System Design

**Status:** Proposed system design  
**Requirements:** [REQUIREMENTS.md](./REQUIREMENTS.md)  
**Low-level design:** [LOW_LEVEL_DESIGN.md](./LOW_LEVEL_DESIGN.md)

This document includes the system architecture, data flow, structural design,
and data model. Diagrams use Mermaid and render in GitHub Markdown.

## 1. Architectural design

The browser uses the Next.js frontend. The frontend calls the separate Node.js
API. The API owns validation, authentication, rate limiting, platform checks,
and saved-item access. MongoDB is private to the backend.

```mermaid
flowchart LR
    visitor["Visitor"]

    subgraph frontend["Frontend deployment"]
        next["Next.js<br/>SEO pages + interactive checker"]
    end

    subgraph backend["Backend deployment / trust boundary"]
        api["Express API<br/>request validation + auth"]
        limiter["Rate and concurrency limits"]
        check["Username check service"]
        auth["Authentication/session service"]
        saved["Saved username service"]
        adapters["Platform adapters"]
        cache[("Short-lived cache")]

        api --> limiter
        limiter --> check
        limiter --> auth
        limiter --> saved
        check <--> cache
        check --> adapters
    end

    mongo[("MongoDB<br/>users, sessions, saved items")]
    providers["Permitted platform endpoints<br/>YouTube | Instagram | X | GitHub"]

    visitor -->|"HTTPS"| next
    next <-->|"HTTPS JSON API"| api
    auth -->|"account + session data"| mongo
    saved -->|"owner-scoped records"| mongo
    adapters <-->|"bounded lookup requests"| providers
```

### Deployment view

- **Local:** Docker Compose runs separate frontend, backend, and MongoDB
  services; MongoDB uses a persistent volume.
- **Production:** frontend and API are deployed separately behind HTTPS.
  MongoDB is private or managed and is not exposed to the public internet.
- The frontend never receives database credentials or platform API secrets.
- The backend only contacts fixed provider endpoints; a visitor cannot supply
  an arbitrary URL.

### Component responsibilities

- **Next.js frontend:** renders indexable public pages and the interactive
  checker; cancels stale checks and prompts for sign-in only when saving.
- **Express API:** validates requests, applies rate limits, and routes requests
  to the relevant service.
- **Username check service:** coordinates selected adapters, cache lookups,
  timeouts, and partial-result responses.
- **Platform adapters:** contain provider-specific validation, permitted lookup
  methods, profile links, and response-to-status mapping.
- **Authentication/session service:** verifies sessions and provides the
  authenticated user identity to protected operations.
- **Saved username service:** creates, lists, organizes, rechecks, exports, and
  deletes records scoped to the current user.
- **MongoDB repositories:** isolate database operations and enforce indexes
  and owner-scoped queries.
- **Cache and abuse controls:** reduce duplicate provider traffic and limit
  automated abuse; unknown results are not presented as available.

### SEO and reliability

- Render public landing and information pages with Next.js metadata, canonical
  URLs, sitemap, and robots rules.
- Mark account pages and saved lists `noindex`; do not create indexable URLs for
  arbitrary username searches.
- Give each platform request its own timeout. A blocked or failed provider
  returns `unknown` without hiding results from other platforms.
- Use bounded concurrency and short-lived caching. Recheck saved results
  instead of treating an old snapshot as current.

## 2. Data flow diagrams

### 2.1 Context / Level 0

```mermaid
flowchart LR
    visitor["Visitor / signed-in user"]
    app["IsItBrand web application"]
    platforms["YouTube, Instagram, X, GitHub"]
    data[("MongoDB")]

    visitor -->|"username, platform choices"| app
    app -->|"per-platform status + profile links"| visitor
    app -->|"permitted public lookup"| platforms
    platforms -->|"profile response / block / error"| app
    app -->|"account and saved-item operations"| data
    data -->|"user-owned records"| app
```

Anonymous searches are not written to search history. MongoDB stores account
and saved-item data only.

### 2.2 Guest username check / Level 1

```mermaid
flowchart TD
    user["Visitor enters username"]
    ui["Next.js search UI"]
    validate["Validate input and platform allowlist"]
    limit["Apply rate and concurrency limits"]
    cache{"Fresh result in cache?"}
    adapters["Call selected platform adapters concurrently"]
    platform["Fixed public platform endpoints"]
    combine["Normalize results per platform"]
    result["Return taken / likely available / unknown / invalid format"]

    user --> ui --> validate --> limit --> cache
    cache -->|"hit"| combine
    cache -->|"miss"| adapters
    adapters --> platform
    platform -->|"response or failure"| adapters
    adapters --> combine --> result --> ui
```

Each adapter has its own timeout. A blocked or inconclusive platform returns
`unknown`; it does not prevent other platforms from returning results. Only
clear `taken` or `likely_available` results may be cached briefly.

### 2.3 Save a username

```mermaid
sequenceDiagram
    actor User
    participant UI as Next.js UI
    participant API as Node.js API
    participant Auth as Session/Auth service
    participant Saved as Saved-item service
    participant DB as MongoDB

    User->>UI: Select Save
    alt No active session
        UI-->>User: Ask to register or sign in
        User->>UI: Complete authentication
        UI->>API: Register or login
        API->>Auth: Verify credentials and create session
        Auth->>DB: Store user/session data
        API-->>UI: Set secure session cookie
    end
    UI->>API: POST saved username
    API->>Auth: Validate session
    Auth-->>API: Authenticated user ID
    API->>Saved: Save username for user ID
    Saved->>DB: Insert owner-scoped record
    DB-->>Saved: Saved record
    Saved-->>API: Success
    API-->>UI: Saved item response
    UI-->>User: Show saved state
```

The backend derives the owner from the authenticated session. It does not trust
a `userId`, status, or profile URL supplied by the browser.

## 3. Structural diagrams

### 3.1 Backend component structure

```mermaid
classDiagram
    class CheckController {
        +check(request)
    }
    class UsernameCheckService {
        +check(username, platforms)
    }
    class PlatformAdapter {
        <<interface>>
        +validateUsername(username)
        +buildProfileUrl(username)
        +check(username, signal)
    }
    class YouTubeAdapter
    class InstagramAdapter
    class XAdapter
    class GitHubAdapter
    class ResultCache {
        +get(platform, normalizedUsername)
        +set(platform, normalizedUsername, result, ttl)
    }
    class AuthService {
        +register(credentials)
        +login(credentials)
        +authenticate(sessionCookie)
        +logout(sessionId)
    }
    class SavedUsernameService {
        +create(userId, input)
        +list(userId, cursor, limit)
        +recheck(userId, itemId)
        +update(userId, itemId, input)
        +delete(userId, itemId)
        +export(userId)
    }
    class UserRepository
    class SessionRepository
    class SavedUsernameRepository

    CheckController --> UsernameCheckService
    UsernameCheckService --> PlatformAdapter
    UsernameCheckService --> ResultCache
    PlatformAdapter <|.. YouTubeAdapter
    PlatformAdapter <|.. InstagramAdapter
    PlatformAdapter <|.. XAdapter
    PlatformAdapter <|.. GitHubAdapter
    AuthService --> UserRepository
    AuthService --> SessionRepository
    SavedUsernameService --> SavedUsernameRepository
```

Controllers translate HTTP requests and responses. Services enforce business
rules. Repositories contain MongoDB access. Platform adapters contain all
provider-specific behavior.

### 3.2 MongoDB entity relationship

`PlatformResult` is an embedded subdocument inside `SavedUsername`, not a
separate MongoDB collection.

```mermaid
erDiagram
    USER ||--o{ SESSION : has
    USER ||--o{ SAVED_USERNAME : owns
    SAVED_USERNAME ||--o{ PLATFORM_RESULT : embeds

    USER {
        ObjectId id PK
        string emailNormalized UK
        string passwordHash
        datetime emailVerifiedAt
        datetime createdAt
        datetime updatedAt
    }

    SESSION {
        ObjectId id PK
        ObjectId userId FK
        string tokenHash UK
        datetime expiresAt
        datetime createdAt
        datetime lastSeenAt
    }

    SAVED_USERNAME {
        ObjectId id PK
        ObjectId userId FK
        string username
        string usernameNormalized
        string platforms
        string collection
        string tags
        datetime lastCheckedAt
        datetime createdAt
        datetime updatedAt
    }

    PLATFORM_RESULT {
        string platform
        string status
        datetime checkedAt
        string profileUrl
        string message
    }
```

`platforms` and `tags` are arrays in the MongoDB document; they are shown as
scalar attributes here to keep the ER diagram syntax readable.

### 3.3 Indexes and ownership

- `users`: unique index on `emailNormalized`.
- `sessions`: unique index on `tokenHash`, TTL index on `expiresAt`, lookup
  index on `userId`.
- `saved_usernames`: unique compound index on `{ userId, usernameNormalized }`
  and list index on `{ userId, updatedAt }`.
- Every saved-item query must include the authenticated `userId`; an item ID
  alone is never sufficient authorization.
- Account deletion removes the user's sessions and saved items in a MongoDB
  transaction.

## 4. Result state and error handling

| State | Meaning | User-facing treatment |
| --- | --- | --- |
| `taken` | A matching public profile was found | Show “Taken” and the profile link |
| `likely_available` | A clear not-found result was received | Show “Likely available” with a caveat |
| `unknown` | Blocked, timed out, or inconclusive | Explain that the platform could not be verified |
| `invalid_format` | Username fails that platform's rules | Explain the platform-specific format |

Unexpected API errors use a standard error envelope with a stable code and
request ID. Provider-specific failures are isolated and returned as `unknown`
for that provider rather than failing the entire multi-platform check.

## 5. Security boundaries

- Browser to frontend and frontend to API use HTTPS in production.
- API validates request bodies and allows only known platform IDs.
- API uses fixed provider destinations to prevent arbitrary outbound requests.
- Cookie-authenticated write operations require CSRF protection.
- Authentication and per-user authorization are checked in the backend.
- Rate limits apply to guest checks, authentication, and saved-item rechecks.
- Secrets stay in environment/deployment configuration and never in frontend
  bundles, Docker images, or source control.
- Public pages may be indexed; account and saved-list pages are `noindex`.

## 6. Design references and open decisions

Detailed field limits, endpoint examples, error codes, cache behavior, Docker
variables, and test cases are specified in [LOW_LEVEL_DESIGN.md](./LOW_LEVEL_DESIGN.md).
Authentication method, exact platform lookup methods, usage thresholds, and
production hosting still require confirmation.
