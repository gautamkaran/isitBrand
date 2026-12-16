# IsItBrand

**Is your username available? Check across platforms.**

IsItBrand is a username availability checker project for creators and small
businesses. It is designed to help people compare a username across platforms
before choosing a name for a new profile or brand.

## Planned experience

1. Enter a username on the homepage without creating an account.
2. Select one or more platforms to check.
3. After typing pauses, the site automatically checks the selected platforms.
   Changing the username or platform selection runs the check again.
4. Review a separate result and profile link for each platform.
5. Create an account or sign in only if you want to save the username.
6. Revisit saved usernames, organize them, and recheck them later.

## Initial platform scope

The first planned version focuses on:

- YouTube
- Instagram
- X
- GitHub

Each platform has its own username rules and may restrict automated checks.
Results are estimates and do not guarantee that a username can be registered.

| Result | Meaning |
| --- | --- |
| **Taken** | A matching public profile appears to exist. |
| **Likely available** | No matching profile was found, but the platform may still reserve the name. |
| **Unknown** | The platform blocked the check or did not return enough information. |
| **Invalid format** | The username does not meet that platform's known format rules. |

## Planned features

- Free username checks without an account.
- Results with explanations, check times, and links to platform profiles.
- Accounts required only for saving usernames.
- Saved usernames organized with collections or tags.
- Recheck, export, and delete saved items.

## Current implementation

The project now has a working vertical slice:

- The Next.js homepage checks usernames through the Express API, debounces input
  by 500 ms, cancels stale requests, and shows a result, check time, and profile
  link for every selected platform.
- **GitHub** and **YouTube** use live, fixed public endpoints. **Instagram** and
  **X** validate format but return **Unknown** until a permitted lookup method
  is verified, so they never claim availability from a failed request.
- The API validates input, applies per-IP rate limits, caches clear results for
  120 seconds, and returns partial results when one provider fails.
- Email/password accounts are implemented: register, login, logout, and
  `GET /api/v1/auth/me`. Session tokens are random, stored only as SHA-256
  hashes in MongoDB, and sent to the browser in an `HttpOnly`, `SameSite=Lax`
  cookie. Passwords use Node's built-in `scrypt`; the Argon2id choice in the
  low-level design is still open.
- Saved usernames are owner-scoped and support collections, tags, cursor
  pagination, recheck, JSON export, and delete. The recheck endpoint has its own
  per-user rate limit. Sign-in, registration, and the `/saved` page are built
  into the frontend, and the homepage can save a username once signed in.
- Choosing sign-in or create-account beside a result keeps the pending username
  and platform choices, then restores and rechecks them after authentication.
- Public About, FAQ, and Privacy pages ship with per-page metadata and canonical
  URLs. The app also serves `sitemap.xml` and `robots.txt`, and marks `/login`,
  `/register`, `/saved`, and `/api/` as non-indexable.

Not implemented yet: email verification, password reset, full account deletion,
and Docker images for the frontend/API.

### Run it locally

1. Start MongoDB:

   ```bash
   docker compose -f infra/docker-compose.yml up -d
   ```

2. Start the API:

   ```bash
   cd backend
   cp .env.example .env
   npm install
   npm run dev
   ```

   The API listens on `http://localhost:4000`; `GET /health` reports readiness.
   `GITHUB_TOKEN` is optional and stays server-side.

3. Start the frontend in another terminal:

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

   Open `http://localhost:3000`. Browser calls go to same-origin `/api/v1/*` and
   are proxied to `API_BASE_URL` (default `http://localhost:4000`).

Run backend tests and type checks from `backend/` with `npm test` and
`npm run typecheck`. Run frontend interaction tests and lint from `frontend/`
with `npm test` and `npm run lint`.

## Privacy and security goals

- Do not save anonymous searches as search history.
- Keep account data and saved usernames private to their owner.
- Use backend validation, rate limits, secure sessions, and protected secrets.
- Use only permitted platform lookup methods. If a check is blocked or
  inconclusive, show **Unknown** instead of claiming the username is available.

These are design goals, not claims about features already implemented.

## Planned technology

- **Frontend:** Next.js for the website and SEO-friendly public pages.
- **Backend:** A separate Node.js API.
- **Database:** MongoDB for accounts and saved usernames.
- **Local development:** Docker Compose for the frontend, backend, and database.

The exact authentication method, platform lookup methods, and production
hosting are still to be decided.

## Documentation

- [Product Requirements](docs/REQUIREMENTS.md) - audience, user flows, scope,
  and acceptance criteria.
- [System Design](docs/SYSTEM_DESIGN.md) - architecture, data flows, structural
  diagrams, and data model. This document includes the high-level design (HLD).
- [Low-Level Design](docs/LOW_LEVEL_DESIGN.md) - proposed API contracts,
  MongoDB documents and indexes, security details, and test plan.

## Contributing

The product and technical decisions are still being refined. Please review the
design documents before proposing implementation changes.