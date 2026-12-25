# EduTrack on campus

[Live app](https://edutrack-bennett.onrender.com/) · [Campus sources](docs/campus.md) · [Deployment guide](docs/deployment.md)

## Available today

Visitors can find rooms, plan outdoor walks and share links or QR codes. Students can save places and open class locations from their timetable. Faculty can see staff notices and parking information.

The public app runs on Render with persistent Cloudflare D1 storage. The first administrator is active. Administrators manage the directory, users, schedules, parking and announcements from the app.

## What still needs checking

- **Buildings and paths.** The directory is based on records from 2023–2025. Confirm current room assignments, entrances, accessible paths and coordinates for P and T Blocks. Indoor corridors and stairs are outside the route estimate.
- **Parking.** Counts need a person to confirm capacity and occupancy. An unknown count gives no indication of how many spaces are free.
- **Accounts.** Registration does not verify university affiliation. Check the account holder before assigning private schedules or staff access. Email delivery and password recovery are still pending.
- **Rollout.** Check installation and QR links on physical phones, then test database backup and recovery before a wider rollout.

[Report a campus correction](https://github.com/MohdTohid/EduTrack/issues/new?template=campus-correction.md) with the place, the change and the date you checked it.

## Test coverage

The [test commands](README.md#working-on-edutrack) cover the production build, TypeScript, API permissions, timetable conflicts, persistence and Worker migrations. The Playwright suite covers desktop and mobile layouts, QR sharing, geolocation, accounts, admin edits and offline recovery.

Student account tests cover Gmail and Bennett addresses, common domain typos, empty fields, password length limits, duplicate registrations, failed logins and access to restricted pages. They use temporary databases so test accounts stay out of the live directory.

The live Render deployment has also been checked for directory access, sign-in and the administrator’s Users page after a reload. The optional Docker and managed PostgreSQL setup still needs a live deployment test.
