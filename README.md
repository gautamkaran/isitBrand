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