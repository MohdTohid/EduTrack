# Hosting EduTrack

## Publish to ChatGPT Sites

The [public site](https://edutrack-bennett.pablochocoba-9373.chatgpt.site/) uses a Worker and a persistent D1 database. A push to [GitHub](https://github.com/MohdTohid/EduTrack) updates the source. To make the change visible online, publish the tested revision to the **existing** site.

1. Check out the revision you want to release and run `npm ci` with Node.js 24. Run the checks in the [README](../README.md).
2. In the existing EduTrack Sites project, sync the reviewed source from that revision. Preserve the site's private project configuration and the `DB` binding. Keep local databases, private setup files, test captures and environment files out of the release.
3. Run `npm run build:site` and `npm run test:site` from the project root. The build bundles the shared React UI, public assets and Worker at `dist/server/index.js`. It reads directory data from a clean temporary database. Local users, schedules and edits stay local.
4. Use the Sites publishing workflow to save the matching source and release package and deploy it with the existing audience. Sites applies schema migrations from [drizzle](../drizzle/) before the Worker starts. Add a new numbered migration for future schema changes. Keep applied files unchanged.
5. Check [health](https://edutrack-bennett.pablochocoba-9373.chatgpt.site/api/health), open the directory, try a room search and recheck a previously saved place after signing in. In a fresh database the first API request seeds 167 public records once. Existing records survive a code release.

To request a release after editing on GitHub, ask Codex to publish the latest `MohdTohid/EduTrack` main branch to the existing EduTrack site and verify it.

### Hosted identity and setup

Sites supplies a verified user ID and email at sign-in. The Worker relies on that trusted gateway and must only run behind it. A visitor can browse anonymously. A signed-in person receives a student profile.

For a new installation, generate a high-entropy private code and set its SHA-256 digest as the secret `SETUP_DIGEST` in Sites. Use the original code in **My profile → Set up administrator access**. Only the first administrator can be activated this way. The code is separate from the local setup file. Keep the raw code out of GitHub and client code.

## Next.js configuration

Local development and production preview need no environment file. For other settings copy `.env.example` to `.env.local` or use your hosting provider's secret manager. Never include a database URL or setup code in the repository or client bundle.

| Variable | Meaning |
| --- | --- |
| DATA_DIR | Local PGlite and initial setup code directory. Defaults to ./data. Use only one running process per directory |
| SEED_CAMPUS | Defaults to true. Set false before the first migration to start with an empty directory. The map background remains Bennett's campus |
| DATABASE_URL | PostgreSQL connection URL. Required for a public Next.js server. Use the provider's private network or verified TLS configuration |
| APP_ORIGIN | Exact public HTTPS origin without a trailing slash. When unset, API access is limited to loopback hostnames. Enables Secure cookies |
| ADMIN_SETUP_CODE | Random secret of at least 20 characters for hosted first-admin activation. Use 32 random bytes. Disable after activation. Local mode generates its own code in DATA_DIR |
| TRUST_PROXY | Defaults to false. Enable only behind a proxy that replaces X-Real-IP with a verified value and prevents direct access |
| PORT | Set by the host at startup. Defaults to 3000 locally |
| CHROME_CHANNEL | Optional Playwright browser channel, defaults to chrome |

The frontend uses relative same-origin API calls. No cross-origin allowlist, mail provider, external route service or additional signing secret is required. Keep everything on the same HTTPS hostname.

## Optional managed PostgreSQL deployment

Use a single Node web service and a persistent managed PostgreSQL instance. The checked-in Dockerfile can be used on a container host. For Render, the native Node service avoids running a separate frontend. Review provider costs, storage, data region and backup retention before creating resources.

1. Connect a clean Git checkout to your host. Keep local databases, credentials and environment files outside the repository.
2. Create [managed PostgreSQL](https://render.com/docs/postgresql-creating-connecting) in the intended region. Restrict external access. Save the internal connection URL in the web service's secret settings.
3. Create a [Render web service](https://render.com/docs/web-services) from that repository in the same region. Use Node 24 and the repository root. Use `npm ci --include=dev && npm run build` as build command and `npm start -- -H 0.0.0.0` as start command. The service uses the provider's PORT. Set the health check path to `/api/health`.
4. Configure DATABASE_URL, APP_ORIGIN, ADMIN_SETUP_CODE and SEED_CAMPUS. Use the assigned public HTTPS URL for APP_ORIGIN, or the verified custom domain if configured. If the hostname is assigned after creation, update it and redeploy. Generate a new secret locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` and keep it private.
5. Use `npm run db:migrate` as a pre-deploy command when supported. Otherwise the first health request applies migrations under a database lock. The database user needs permission to create the schema. A hosted database starts separately from the desktop database.
6. Check that HTTPS loads, `/api/health` returns 200 and `/api/campus` has the expected number of entries. Register the owner, activate administration through the profile, then remove ADMIN_SETUP_CODE from the provider settings and restart. Verify registration and logout on the canonical origin.
7. Test a second account, confirm /api/admin is forbidden for a student, verify a private timetable and a parking update, then restart the service and recheck persistence. Review records on site before distributing QR codes. Enable backups and test restoring them. Monitor application errors, database pool use and rate limits.

For a container deployment, build with `docker build -t edutrack .` and run behind an HTTPS reverse proxy with `docker run --env-file /path/to/private.env -p 127.0.0.1:3000:3000 edutrack`. Host secrets stay outside the image. The runtime uses the same migration and health-check behavior.
