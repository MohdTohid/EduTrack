<p align="center">
  <img src="public/icon192.png" alt="" width="72" />
</p>
<h1 align="center">EduTrack</h1>
<p align="center">
  Find a classroom, plan your walk and check your next class at<br />
  <strong>Bennett University · Greater Noida</strong>
</p>
<p align="center">
  <strong><a href="https://edutrack-bennett.onrender.com/">Open EduTrack</a></strong> &nbsp; · &nbsp;
  <a href="#run-locally">Quick start</a> &nbsp; · &nbsp;
  <a href="docs/architecture.md">API guide</a> &nbsp; · &nbsp;
  <a href="docs/campus.md">Campus sources</a>
</p>

[![EduTrack on desktop with campus search, map, room finder, parking and timetable](docs/images/campus.jpg)](https://edutrack-bennett.onrender.com/)

## From a room code to a route

Try **B-LA-104** in the search bar. Open the Drone Innovation Lab, choose **Directions**, then pick a starting point. To send the same destination to a friend, choose **Share** on the place card.

| Find a floor | Check the room | Plan the walk |
| :---: | :---: | :---: |
| ![Room finder filtered to B Block, floor 1](docs/images/rooms.jpg) | ![Drone Innovation Lab details with directions and sharing](docs/images/lab.jpg) | ![Estimated route from Main Entrance to B Block](docs/images/route.jpg) |

The starter directory covers **167 places** across campus, including **146 rooms** in **6 buildings**. Its source documents date from 2023–2025. EduTrack is an independent project. Routes are approximate, and indoor corridors, door access and recent room changes still need on-site checks. [See how the map was built](docs/campus.md).

## Who can do what

| Access | Features |
| --- | --- |
| Visitor | Search by room, floor or building, follow a route, share a QR link and see public notices and reported parking counts. |
| Student | Save places, review a weekly timetable and open the next class location. |
| Faculty | See faculty notices and a parking overview alongside personal tools. |
| Administrator | Edit the directory, assign classes, update parking, manage roles and publish notices by audience. |

Parking counts come from administrators. Device location is optional and stays in the browser.

## Run locally

Use **Node.js 24** and npm. The first migration creates an embedded PostgreSQL database in `data/postgres` using PGlite.

```sh
git clone https://github.com/MohdTohid/EduTrack.git
cd EduTrack
npm ci
npm run db:migrate
npm run dev
```

Open [localhost on port 3000](http://127.0.0.1:3000). On Windows, use `npm.cmd` if PowerShell blocks `npm`. Stop the development server before running another process against the same local database.

<details>
<summary><strong>Activate the first administrator</strong></summary>

1. On [EduTrack](https://edutrack-bennett.onrender.com/) or a local installation, choose **Sign in → Create account**. Enter your name, email and password. A new account starts as a student.
2. Open **My profile → Set up administrator access**.
3. Use the private code from `data/setup-code.txt` for local development. Online, use the separate code held by the site owner. Select **Activate administrator**.
4. Open **Admin**. Add or verify buildings before rooms, assign classes to registered users and enter parking counts only when known. Timetables use Indian Standard Time.

Activation closes after the first administrator is created. Keep setup codes private. Verify university affiliation before assigning roles or private schedules.

</details>

## How it fits together

The React and TypeScript interface uses Tailwind CSS and Leaflet. Locally, one Next.js process serves the pages and REST API. Run `npm run dev` to start both. For custom settings, copy [`.env.example`](.env.example) to `.env.local` and follow the [configuration guide](docs/deployment.md). Leave `DATABASE_URL` unset to use the embedded database.

| Runtime | Sign-in | Storage |
| --- | --- | --- |
| [Render](https://edutrack-bennett.onrender.com/) | Email and password with a session cookie | Persistent D1 via the EduTrack Worker |
| Local Next.js | Email and password with a session cookie | PGlite or managed PostgreSQL |
| [Sites](https://edutrack-bennett.pablochocoba-9373.chatgpt.site/) | ChatGPT account | Same D1 database, separate user profiles |

## Where to make changes

| Change | Start here |
| --- | --- |
| Homepage and search | [Home.tsx](components/Home.tsx) · [Campus.tsx](components/Campus.tsx) |
| Colors, typography and mobile layout | [globals.css](app/globals.css) · [public assets](public/) |
| Campus map and walking paths | [MapView.tsx](components/MapView.tsx) · [plan.ts](lib/plan.ts) · [routing.ts](lib/routing.ts) |
| Timetable, parking and profile | [Personal.tsx](components/Personal.tsx) |
| Admin tools and input rules | [Admin.tsx](components/Admin.tsx) · [validation.ts](server/validation.ts) |
| API and storage | [Next.js server](server/) · [Sites Worker](hosting/worker.mjs) · [database guide](docs/architecture.md) |

For routine directory changes, use **Admin** in the running app. The seed files initialize new databases. Editing them does not replace existing campus records.

### Publish a change

Render watches [`main`](https://github.com/MohdTohid/EduTrack/tree/main) for the public Next.js app. Changes to the storage Worker or D1 migrations need a separate Sites publish. See the [release guide](docs/deployment.md) for the order of operations and verification steps.

### Verify a change

```sh
npm run build
npm run typecheck
npm test
npm run test:ui
npm run build:site
npm run test:site
```

The tests use temporary data. The browser suite needs Chrome or `CHROME_CHANNEL=msedge`. For a local production preview after building, run `npm start -- -H 127.0.0.1 -p 3000`.

---

Owner and sole developer · [**Tohid Sayed**](https://github.com/MohdTohid) · [Testing and limitations](PROJECT_STATUS.md) · [Report a problem](https://github.com/MohdTohid/EduTrack/issues)
