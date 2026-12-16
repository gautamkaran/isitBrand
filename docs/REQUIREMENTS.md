# IsItBrand Product Requirements

**Status:** Initial draft based on product discussion  
**Product name:** IsItBrand (working name)

## 1. Product summary

IsItBrand helps a person check whether a username appears to be in use across
multiple platforms, then save interesting candidates to revisit later.

The checker is an estimate, not a guarantee that a username can be registered.
Platforms may reserve names, restrict automated checks, or provide insufficient
information to verify availability.

## 2. Target users

Primary users are people choosing a name for a new creator profile or small
business brand. The product should help them compare a username across several
platforms without requiring an account just to search.

## 3. Product flows

### 3.1 Free search

1. A visitor opens the homepage and enters a username.
2. The visitor selects one or more platforms.
3. The site checks the selected platforms and displays a result for each.
4. The visitor can open the corresponding public profile page.
5. Search does not require an account.

### 3.2 Save a username

1. A visitor selects **Save** on a result.
2. If not signed in, the site asks the visitor to create an account or sign in.
3. The saved username is stored in that user's account.
4. The user can later view, recheck, organize, export, or delete saved items.

Anonymous searches are not added to a user's saved list or search history.

## 4. Functional requirements

### 4.1 Username checks

- Initial platform scope: YouTube, Instagram, X, and GitHub.
- Allow checking one or multiple selected platforms.
- Show one of these statuses per platform:
  - **Taken:** evidence of a matching public account was found.
  - **Likely available:** no matching account was found; this is not a
    registration guarantee.
  - **Unknown:** the platform blocked the request or the response was
    inconclusive.
  - **Invalid format:** the username does not meet the platform's known format
    rules.
- Display the check time, a short explanation, and a link to the platform page.
- Use a platform-appropriate public or documented check method. Do not bypass
  access controls or anti-bot protections. Return **Unknown** when a reliable
  check cannot be made.
- Apply input validation, request timeouts, caching, and bounded concurrency.

### 4.2 Accounts and saved items

- Accounts are required only for saving items, not for searching.
- A user's saved items must only be visible to that user.
- Users can create and manage saved collections using folders or tags.
- Users can recheck, export, and delete their saved items.
- Account deletion must also provide a way to delete associated saved data.

### 4.3 Website and SEO

- Provide an SEO-friendly public homepage and useful public information pages.
- Support page titles, descriptions, canonical URLs, sitemap, and robots rules.
- Do not index private account pages or user-specific saved lists.
- Make the search and results interface responsive and keyboard accessible.

## 5. Security and privacy requirements

Implement and test the relevant security controls from the OWASP Top 10.

- Rate-limit search, sign-in, and save endpoints to reduce automated abuse.
- Validate inputs on the backend; do not rely on browser-side checks.
- Only call fixed, approved platform endpoints; never fetch a user-provided URL.
- Enforce authentication and per-user authorization for saved data.
- Use maintained authentication and password-hashing libraries; do not invent
  cryptography or store plain-text passwords.
- Protect sessions and cookies, use HTTPS in production, and apply appropriate
  security headers and CSRF protections.
- Keep credentials and signing keys in environment or deployment secret
  storage, never in source control or browser code.
- Avoid logging passwords, tokens, or unnecessary personal/search data.
- Keep dependencies updated and review container configuration before release.
- Provide users with controls to export and delete their saved data.

## 6. Proposed technical direction

These are the current proposed choices, subject to confirmation before
implementation:

- **Frontend:** Next.js, kept separate from the backend to support SEO.
- **Backend:** A separately deployable Node.js API (Express or Fastify).
- **Database:** MongoDB for account and saved-item data.
- **Containers:** Docker and Docker Compose for local development.
- **Production database:** Hosting choice is still open. Do not expose a
  database port publicly.

The backend is responsible for platform checks, authentication, authorization,
rate limits, and database access. The frontend must not contain database
credentials or privileged API secrets.

## 7. Initial acceptance criteria

- A visitor can search without signing in.
- A visitor can select platforms and see a separate, clearly labeled result for
  each selected platform.
- A blocked or inconclusive platform response displays **Unknown**, not a
  misleading **Likely available** result.
- Saving a result requires sign-in; a user cannot access another user's saved
  items.
- Signed-in users can organize, recheck, export, and delete saved items.
- The app can be started locally using Docker Compose with persistent local
  MongoDB data.
- Public pages expose SEO metadata, while private account pages are not
  indexable.

## 8. Later possibilities

These are not required for the initial version:

- Availability-change email notifications.
- Domain-name checks.
- Team sharing and workspaces.

## 9. Decisions to confirm before implementation

- Final product name and domain.
- Exact platform-check methods and any platform-specific restrictions.
- Authentication method (for example, email/password or an identity provider).
- Search limits for anonymous and signed-in users.
- Production hosting and MongoDB deployment.
