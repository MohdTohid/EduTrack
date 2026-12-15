CREATE TABLE campus_versions(version INTEGER PRIMARY KEY);
--> statement-breakpoint
CREATE TABLE users(
  id TEXT PRIMARY KEY, identity_key TEXT UNIQUE NOT NULL, email TEXT NOT NULL, name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student' CHECK(role IN ('student','faculty','admin')),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)), department TEXT NOT NULL DEFAULT '',
  setup_attempts INTEGER NOT NULL DEFAULT 0, retry_at INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE places(
  id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('room','building','parking','location')),
  code TEXT NOT NULL, category TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
  building_id TEXT REFERENCES places(id) ON DELETE RESTRICT, floor INTEGER, floors INTEGER,
  lat REAL, lng REAL, total INTEGER, occupied INTEGER, artwork INTEGER, source TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL, CHECK((lat IS NULL)=(lng IS NULL)),
  CHECK(kind!='room' OR (building_id IS NOT NULL AND floor IS NOT NULL)),
  CHECK((total IS NULL AND occupied IS NULL) OR (total IS NOT NULL AND occupied IS NOT NULL AND occupied BETWEEN 0 AND total))
);
--> statement-breakpoint
CREATE UNIQUE INDEX place_code ON places(coalesce(building_id,''),lower(code));
--> statement-breakpoint
CREATE TABLE saved(
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE, place_id TEXT REFERENCES places(id) ON DELETE CASCADE,
  PRIMARY KEY(user_id,place_id)
);
--> statement-breakpoint
CREATE TABLE timetable(
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  room_id TEXT NOT NULL REFERENCES places(id) ON DELETE RESTRICT, subject TEXT NOT NULL, faculty TEXT NOT NULL,
  day INTEGER NOT NULL CHECK(day BETWEEN 0 AND 6), starts TEXT NOT NULL, ends TEXT NOT NULL CHECK(ends>starts),
  UNIQUE(user_id,day,starts)
);
--> statement-breakpoint
CREATE TABLE announcements(
  id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, audience TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE activity(
  id INTEGER PRIMARY KEY AUTOINCREMENT, actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL, created_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE parking_records(
  id INTEGER PRIMARY KEY AUTOINCREMENT, place_id TEXT NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  total INTEGER NOT NULL, occupied INTEGER NOT NULL, actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);
