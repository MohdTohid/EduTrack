# Architecture and API

## Application

The Next.js application uses React, TypeScript, Tailwind, PostCSS and Lucide. It includes locally served Plus Jakarta Sans, Leaflet, QR generation, Zod, PostgreSQL drivers and Playwright. There is no second API process.

| Path | Responsibility |
| --- | --- |
| app/layout.tsx, app/page.tsx, app/globals.css | App shell, metadata, typography and responsive styling |
| components/Campus.tsx, Home.tsx, Common.tsx | Hash navigation, search, dialogs, QR links and shared controls |
| components/MapView.tsx, Personal.tsx, Admin.tsx | Interactive map, account and schedule views, administration |
| lib/models.ts, client.ts | Shared data types, search and HTTP client |
| lib/plan.ts, routing.ts | Registered map geometry, path graph and shortest-path estimates |
| app/api/[...path]/route.ts | Same-origin Next.js route handler, responses and authentication flows |
| server/security.ts, admin.ts | Passwords, sessions, throttling, validation, authorization and mutations |
| server/database.ts, db/, scripts/migrate.ts | Local PGlite or hosted PostgreSQL, migrations and source data |
| public/ | Icons, illustrations, manifest, service worker, offline page |
| tests/ | Isolated API and browser tests against a built server |
| hosting/client.jsx, hosting/build.mjs | Sites entry point and esbuild bundler for the shared React interface |
| hosting/worker.mjs, drizzle/ | Hosted Worker, Sites identity and persistent D1 schema |
| server/hosted.ts, hosting/email.mjs | Render session cookies, password verification and authenticated requests to the Worker |
| server/validation.ts | Input schemas and paging shared by both backends |

## Hosted runtime

The public Next.js deployment on Render verifies passwords with scrypt and issues HTTP-only session cookies. The server calls a fixed Worker endpoint with a server credential. The Worker stores salted password hashes, session digests and login attempt counters in D1. Public requests cannot select internal account operations. The original Sites interface keeps platform sign-in and uses a distinct identity for each verified platform ID.

Both interfaces share the same campus records. The Worker checks the role and active flag on requests and scopes bookmarks and classes to the signed-in profile. D1 batches group related writes. Schema migrations are in [drizzle](../drizzle/). The initial directory load uses a version marker to avoid overwriting edits on later deployments.

The API below describes Next.js. Sites serves the same campus, profile, bookmark, setup and administrative operations. Registration, password login, logout and cookie session handling belong to the Next.js runtime. Sites keeps its own users and records separate from PostgreSQL.

## PostgreSQL database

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

Prefix every path with `/api/`. Mutation requests use JSON and must include the matching Origin. Cookie sessions are HTTP-only, SameSite=Lax, expire after seven days and use the Secure host prefix over HTTPS. Cookies are rotated on login. Access is evaluated from the database. API responses are private and no-store. Sensitive endpoints limit attempts by account and by trusted client IP or global fallback. The JSON body limit is 16 KiB.

| Method and path | Access | Input and result |
| --- | --- | --- |
| GET health | Public | Verifies DB connectivity and returns ok |
| GET campus | Public | Places and public notices. Adds profile, personal classes, saved IDs and role notices for a signed-in account |
| GET places | Public | Optional q, kind, category, building_id, floor, page and limit. Defaults to 50, maximum 200 per page |
| POST auth/register | Public | name, email, password (10–128 characters). Creates a student and session |
| POST auth/login | Public | email and password |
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

The browser loads a single directory snapshot for instant campus-wide search. Administrative collections are paged on the API and currently joined in the browser for selectors. For larger institutions switch selectors to paged search. Route calculations and optional browser GPS stay on the device. The service worker caches only the public offline page and logo.
