<p align="center">
  <img src="public/mark.svg" alt="" width="52" />
</p>
<h1 align="center">EduTrack</h1>
<p align="center">An independent campus guide for Bennett University, Greater Noida</p>
<p align="center">
  <strong><a href="https://edutrack-bennett.onrender.com/">Open EduTrack</a></strong> &nbsp; · &nbsp;
  <a href="https://edutrack-bennett.onrender.com/#rooms">Find a room</a> &nbsp; · &nbsp;
  <a href="https://edutrack-bennett.onrender.com/#map">Campus map</a> &nbsp; · &nbsp;
  <a href="#run-locally">Run locally</a>
</p>

[![EduTrack home page with campus search, map, room finder and timetable](docs/images/campus.jpg)](https://edutrack-bennett.onrender.com/)

## Where’s B-LA-104?

A timetable might give you just a room code. Type **B-LA-104** into EduTrack and you’ll find the **Drone Innovation Lab** on the first floor of **B Block**. Choose **Directions** and start from **Main Entrance** to see the walk. If a friend is meeting you there, **Share** gives you a link and a QR code for the room.

| [Find the floor](https://edutrack-bennett.onrender.com/#rooms) | [Open the lab](https://edutrack-bennett.onrender.com/#place/lab-b-la-104) | [Plan the walk](https://edutrack-bennett.onrender.com/#map/lab-b-la-104) |
| :---: | :---: | :---: |
| [![Room finder showing the first floor of B Block](docs/images/rooms.jpg)](https://edutrack-bennett.onrender.com/#rooms) | [![Drone Innovation Lab with directions and sharing](docs/images/lab.jpg)](https://edutrack-bennett.onrender.com/#place/lab-b-la-104) | [![Estimated walk from Main Entrance to B Block](docs/images/route.jpg)](https://edutrack-bennett.onrender.com/#map/lab-b-la-104) |

Anyone can search the directory, share a destination or check [parking](https://edutrack-bennett.onrender.com/#parking). Sign in to bookmark places and see your [weekly timetable](https://edutrack-bennett.onrender.com/#timetable) once an administrator adds your classes. Faculty can also read staff notices.

### What the map covers

The starting directory has **146 rooms in 6 buildings**, plus 14 other campus locations and a parking area. It draws on [university documents from 2023–2025](docs/campus.md). Walking times cover mapped outdoor paths. Leave a little extra time to find the entrance, stairs and room. Parking counts come from staff updates.

Found a room that moved? [Send a campus correction](https://github.com/MohdTohid/EduTrack/issues/new?template=campus-correction.md) with the room code and the floor you saw on the sign.

## Run locally

Use Node.js 24 and npm. The first migration creates a local PostgreSQL database with PGlite in `data/postgres`.

```sh
git clone https://github.com/MohdTohid/EduTrack.git
cd EduTrack
npm ci
npm run db:migrate
npm run dev
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). On Windows, use `npm.cmd` if PowerShell blocks `npm`. Run one server at a time against this data folder.

<details>
<summary>Try the admin tools on a fresh local installation</summary>

1. Choose **Sign in → Create account**. New accounts start as students.
2. Open **My profile → Set up administrator access** and enter the code from your local `data/setup-code.txt`.
3. Select **Activate administrator**, then open **Admin → Users**. From here you can manage accounts and roles. Use **Timetable** to assign a room and class time.

Setup closes once the first administrator is active. Your local accounts and changes stay on your machine.

</details>

## Working on EduTrack

The public app runs on Render. Next.js serves the React interface and API. A Worker on ChatGPT Sites connects the server to persistent Cloudflare D1 storage. The local setup runs without either hosting account.

| If you’re changing… | Start here |
| --- | --- |
| Search, navigation or styling | [Home](components/Home.tsx) · [Campus](components/Campus.tsx) · [CSS](app/globals.css) · [Artwork](docs/artwork.md) |
| Pins and walking routes | [Map view](components/MapView.tsx) · [Campus plan](lib/plan.ts) · [Routing](lib/routing.ts) |
| Profiles, classes or parking | [Personal views](components/Personal.tsx) · [Admin tools](components/Admin.tsx) |
| Sign-in or storage | [API guide](docs/architecture.md) · [Render server](server/hosted.ts) · [Worker](hosting/worker.mjs) |

Use **Admin** for day-to-day corrections to the live directory. Edits to the seed files only affect new installations.

<details>
<summary>Build and test</summary>

```sh
npm run build
npm run typecheck
npm test
npm run test:ui
npm run build:site
npm run test:site
```

The browser tests use Chrome by default. Set `CHROME_CHANNEL=msedge` to use Edge. The last two commands build and test the Sites package.

</details>

[Deploy a change](docs/deployment.md) · [Known limitations](PROJECT_STATUS.md) · [Report a bug](https://github.com/MohdTohid/EduTrack/issues)

Maintained by [Tohid Sayed](https://github.com/MohdTohid)
