# EduTrack project status

[Open the app](https://edutrack-bennett.pablochocoba-9373.chatgpt.site/) · [Release guide](docs/deployment.md) · [Campus data](docs/campus.md)

## Implementation

| Area | Completed |
| --- | --- |
| Project foundation | Kept the original Next.js, TypeScript, Tailwind and npm setup. Removed duplicate manifests and restored type checking. |
| Data | PostgreSQL migrations 001–003 populate an empty campus directory. A separate D1 migration and one-time seed support Sites. Both start with 167 public places. |
| Accounts | Student, faculty and administrator roles, personal bookmarks, profile editing, restricted timetables and first-admin activation. |
| Campus | Search, map, walking estimates, QR sharing, notices, parking reports and an editable directory. |
| Interface | Desktop and mobile layouts, web manifest, app icons and offline fallback. API responses stay outside the service worker cache. |
| Publishing | Source lives on GitHub. Sites uses the same React components, a Worker API and its own persistent database. Each code release requires a Sites publish. |

## Checks

- **Production** — Next.js production build and TypeScript checks passed.
- **API** — The Node test runner reported 11 passes including the parent suite. Coverage includes authorization, input validation, conflicting classes, role changes, rate limits and database persistence after restart.
- **Browser** — Playwright exercised desktop, tablet and mobile widths down to 320 px. Flows include QR sharing, geolocation acceptance and denial, account setup, bookmarks, admin edits, schedules and offline recovery.
- **Sites** — The Worker suite uses a disposable SQLite database for migrations, public files, directory initialization, signed-in profiles, role boundaries and private data isolation. The hosted sign-in flow requires a real account.

## Before wider campus use

1. Sign in and activate the first administrator using the private code for the intended environment. Keep the code and account details out of Git and issue reports.
2. Verify room names, current entrances, accessible paths and the missing P and T Block coordinates on site. Record confirmed parking counts through Admin.
3. Verify account holders before assigning roles, schedules or private notices. Neither sign-in method verifies university affiliation. Local password recovery and email delivery are unconfigured.
4. Check installation and QR links on physical phones. Test database backup and recovery before relying on personal records.

The optional Docker and managed PostgreSQL deployment paths have not been tested against a live provider. See the [README](README.md) for test commands.
