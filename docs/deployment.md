# Deploying EduTrack

[Open the live app](https://edutrack-bennett.onrender.com/) · [Check database connectivity](https://edutrack-bennett.onrender.com/api/health) · [View the main branch](https://github.com/MohdTohid/EduTrack/tree/main)

## What runs where

Render serves the public website and its Next.js API. The server calls a Worker on ChatGPT Sites over HTTPS. The Worker reads and writes the existing Cloudflare D1 database. Keep the Sites project and its `DB` binding in place when you redeploy Render.

| Change | How it reaches the live app |
| --- | --- |
| React, CSS, public assets or Next.js | Push to `main` and check the Render deploy for that commit. |
| Worker or D1 schema | Publish the storage changes to the existing Sites project. |
| Room details, classes, parking or notices | Edit the record in Admin. No deployment is needed. |

## Release the web app

1. Run the [build and tests](../README.md#working-on-edutrack) with Node.js 24. Push the reviewed commit to `MohdTohid/EduTrack`.
2. In Render, open **edutrack-bennett → Events**. Check the commit ID and wait for **Live**. If no build starts for a code change, select **Manual Deploy → Deploy latest commit**.
3. Check that [health](https://edutrack-bennett.onrender.com/api/health) returns `{"ok":true}`. Open [B-LA-104](https://edutrack-bennett.onrender.com/#place/lab-b-la-104), try Directions and sign in. Reload a saved place to check that personal data persists.

The [free Render instance](https://render.com/docs/free) can take a while to wake up after an idle period. Check the service logs if the health check keeps failing.

### Render settings

The web service uses Node.js 24 in Singapore. Its build command runs from the repository root.

```sh
npm ci --include=dev && npm run build
```

The start command sets the public origin before Next.js handles requests.

```sh
APP_ORIGIN="${RENDER_EXTERNAL_URL%/}" npm start -- -H 0.0.0.0 -p "$PORT"
```

Use `/api/health` as the health check path. If you switch to a custom domain, update `APP_ORIGIN` to the exact public HTTPS origin without a trailing slash. Check any QR links printed with the old hostname.

### Connecting to D1

- In Render, set `CAMPUS_STORE_ORIGIN` to the existing Sites HTTPS origin without a trailing slash. Set `CAMPUS_STORE_TOKEN` to a private random token of at least 48 characters.
- In Sites, set `STORE_TOKEN_DIGEST` to the SHA-256 hex digest of that token. Keep the raw token on the Render server. Never put it in a public environment variable, issue or build log.
- The two Render settings work as a pair. With either one present, requests use the Worker. A missing or mismatched setting can take the API offline. Check both sides before rotating a token.

## Release a Worker or schema change

1. Add a new numbered [D1 migration](../drizzle/) for schema changes. Leave applied files intact. Keep the Worker compatible with the currently deployed web app.
2. Run `npm run build:site` and `npm run test:site`. The build packages the shared UI, public assets and Worker at `dist/server/index.js`. It generates the starting directory from a temporary database.
3. Publish the reviewed source and build to the existing EduTrack Sites project. Preserve its private settings, audience and database binding. Sites applies the migrations before the Worker starts.
4. Check the Render health endpoint and a saved record before deploying a web app that depends on the new API. The initial directory import runs once per fresh database.

### Accounts and roles

Render uses email and password. The Sites interface uses ChatGPT sign-in. Even if both use the same email, each has its own profile, role, bookmarks and timetable. Check the intended profile in [Admin → Users](https://edutrack-bennett.onrender.com/#admin/users) before assigning a class or changing a role.

A fresh D1 installation uses the secret `SETUP_DIGEST` for first-admin activation. Store the SHA-256 hex digest of a privately generated setup code there. Enter the original code in **My profile → Set up administrator access** on the intended account. Both interfaces share this one-time setup state. Once an administrator exists, manage further access through **Admin → Users**.

## Local and independent PostgreSQL installations

For the [local setup](../README.md#run-locally), leave both `CAMPUS_STORE_*` settings and `DATABASE_URL` unset. PGlite uses `DATA_DIR`, which defaults to `./data`. Set `SEED_CAMPUS=false` before the first migration to start with an empty directory.

To host a separate installation on managed PostgreSQL, omit the Worker settings and configure `DATABASE_URL`, `APP_ORIGIN` and a private `ADMIN_SETUP_CODE` using [the example environment file](../.env.example). Use a private database connection or verified TLS. Enable `TRUST_PROXY` only behind a proxy that replaces `X-Real-IP` and prevents direct access.

Run `npm run db:migrate` against the intended database, start Next.js, activate the first administrator and remove `ADMIN_SETUP_CODE` from the environment. Restart and verify sign-in and persistence. This database starts separately from the live D1 records.
