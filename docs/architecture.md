# Architecture and API

## Following a request

The browser loads `GET /api/campus` when you open EduTrack. This gives [Campus.tsx](../components/Campus.tsx) the directory and any data the current account can see. Search works against that snapshot. [Leaflet](../components/MapView.tsx) draws the map and [routing.ts](../lib/routing.ts) calculates walking distances in the browser. Optional device coordinates stay on the device.

On [the live app](https://edutrack-bennett.onrender.com/), requests follow this path.

```text
Browser
   │  /api/*
   ▼
Next.js on Render
   │  authenticated HTTPS request
   ▼
EduTrack Worker on Sites ──► Cloudflare D1
```

The Next.js [route handler](../app/api/%5B...path%5D/route.ts) checks the request origin and parses the body. [server/hosted.ts](../server/hosted.ts) handles email sign-in and sends requests to a fixed Worker endpoint. The [Worker](../hosting/worker.mjs) checks the server credential, resolves the profile and enforces permissions. [Validation rules](../server/validation.ts) are shared across database implementations.

## Student sign-in

The [account form](../components/AccountForm.tsx) and the Next.js API share the [same input checks](../lib/account.ts). A new account needs a name with at least one letter, a complete email address and a password of 10–128 characters. Passwords keep their original spacing, but spaces alone are invalid.

Addresses are trimmed and lowercased. Gmail, `@bennett.edu.in` and other email providers work. The form flags common spelling mistakes and asks before changing a domain. These checks do not verify ownership of an inbox or university enrolment.

## Accounts in the live database

| D1 table | What it stores |
| --- | --- |
| `users` | Profile, sign-in identity, department, role and active status |
| `email_credentials` | Email address and a salted scrypt password hash for each email account |
| `email_sessions` | Session digest, user ID and expiry |
| `email_attempts` | Counters and expiry times for rate limiting |
| `saved` and `timetable` | Each account’s bookmarks and classes |
| `activity` | Administrative changes and the account responsible |

Next.js verifies passwords and issues the session cookie. The [email handler](../hosting/email.mjs) stores only the session digest. [Admin → Users](https://edutrack-bennett.onrender.com/#admin/users) lists profile details and roles. Credentials and session data stay out of the response.

The Sites interface uses the platform identity. A person who signs in there and registers by email on Render has two profiles, even with the same email. The two profiles share the campus directory, parking data and published notices. Roles, schedules and saved places belong to each profile separately.

The [D1 migrations](../drizzle/) define the hosted schema. The Worker groups related writes in batches and marks the first directory import so a redeployment preserves campus edits.

## Local and managed PostgreSQL

With the Worker settings unset, Next.js uses [server/database.ts](../server/database.ts) directly. Local development uses PGlite. Set `DATABASE_URL` for a separate managed PostgreSQL installation. The [deployment guide](deployment.md) covers both configurations.

A transaction applies migrations once. Hosted migrations take a PostgreSQL advisory lock. The migration log records versions 001 (base schema and directory), 002 (library locations) and 003 (venues). Keep published versions immutable and append a version for future changes. Use `npm run db:migrate` with the same environment as the web server. Database writes use parameterized values. Administrative changes and their activity events share a transaction.

| Table | Contents and integrity rules |
| --- | --- |
| users | UUID, normalized unique email, name, department, scrypt hash with salt, role, status and timestamps |
| sessions | SHA-256 digest of a random 32-byte session identifier, owner, expiration. Indexed by owner and expiration |
| attempts | Hashed rate-limit scopes, counters and expiry |
| places | Stable text ID, kind, name, unique code within a parent, category, coordinates, optional art and source. A composite foreign key requires any parent to be a building. Rooms require floor and parent. Parking counts are either both unknown or bounded. Available spaces are derived |
| parking_records | Count changes with time and administrator, linked to the area |
| timetable | User, subject, faculty label, weekday, start, end and room. Composite reference requires a room. Building follows the room. A user row lock serializes overlap checks |
| saved | Unique user and place pair |
| announcements | Title, body, audience and last publication time |
| activity | Timestamped administrator action. Deleting an account nulls its audit reference |
| migrations | Applied version and timestamp |

A referenced room or building cannot be deleted until dependencies are addressed. Deleting an account removes its sessions, saved places and classes. Deleting a parking area removes its count history.

## REST reference

Prefix every path with `/api/`. Mutation requests use JSON and must include the matching Origin. Cookie sessions are HTTP-only, SameSite=Lax, expire after seven days and use the `__Host-` prefix and Secure flag over HTTPS. Cookies are rotated on login. Access is evaluated from the database. API responses are private and no-store. Email sign-in limits attempts by account and globally on D1. The PostgreSQL implementation can also limit attempts by trusted client IP. The JSON body limit is 16 KiB.

| Method and path | Access | Input and result |
| --- | --- | --- |
| GET health | Public | Verifies DB connectivity and returns ok |
| GET campus | Public | Places and public notices. Adds profile, personal classes, saved IDs and role notices for a signed-in account |
| GET places | Public | Optional q, kind, category, building_id, floor, page and limit. Defaults to 50, maximum 200 per page |
| POST auth/register | Public | name, email, password (10–128 characters). Creates a student and session |
| POST auth/login | Public | email and password (10–128 characters) |
| POST auth/logout | Any | Revokes session and clears cookie |
| GET profile | Signed in | Current profile |
| PATCH profile | Signed in | name and department |
| POST auth/setup | Signed in | code. Permitted only before first administrator |
| PUT or DELETE saved/{placeId} | Signed in | Save or remove a bookmark |
| GET admin | Administrator | Paged users, announcements, classes, aggregate counts and latest 50 actions. Same page and limit rules as places |
| POST admin/{collection} | Administrator | Create places, timetable or announcements |
| PATCH admin/{collection}/{id} | Administrator | Submit all editable fields for a record. Users take role and active only |
| DELETE admin/{collection}/{id} | Administrator | Delete an unblocked record, including another account |

Place fields are kind, code, name, category, description, building_id, floor, floors, lat, lng, total and occupied. Use null for absent numbers. A place retains its kind. Classes accept user_id, subject, faculty, room_id, day (0 Sunday through 6 Saturday), starts and ends in 24-hour HH:MM. Notices accept title, body and audience (all, faculty or student).

Success returns JSON and HTTP 200 or 201. Errors return a JSON error string. Codes include 400 for validation, 401 for sign-in, 403 for permissions or origin, 404 for unrecognized records, 409 for duplicates or references, 413 for payload size, 415 for content type, 429 for throttling and 503 for server failures.

The admin interface combines paged API responses to populate its selectors. The [service worker](../public/sw.js) caches the offline page and logo. Private API responses stay out of the cache.
