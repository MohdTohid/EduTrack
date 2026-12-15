CREATE TABLE users(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL, email text NOT NULL UNIQUE CHECK(email=lower(email)),
 password_hash text NOT NULL, role text NOT NULL DEFAULT 'student' CHECK(role IN ('student','faculty','admin')),
 department text NOT NULL DEFAULT '', active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sessions(
 hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 expires timestamptz NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE INDEX sessions_expiry ON sessions(expires);
CREATE TABLE places(
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
 kind text NOT NULL CHECK(kind IN ('building','location','parking','room')),
 name text NOT NULL, code text NOT NULL, category text NOT NULL,
 description text NOT NULL DEFAULT '', building_id text,
 building_kind text GENERATED ALWAYS AS ('building'::text) STORED,
 floor int, floors int CHECK(floors>0),
 lat double precision CHECK(lat BETWEEN -90 AND 90), lng double precision CHECK(lng BETWEEN -180 AND 180),
 total int, occupied int, artwork smallint, source text NOT NULL DEFAULT '',
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,kind),
 FOREIGN KEY(building_id,building_kind) REFERENCES places(id,kind) ON DELETE RESTRICT,
 CHECK((lat IS NULL)=(lng IS NULL)),
 CHECK(kind!='room' OR (floor IS NOT NULL AND building_id IS NOT NULL)),
 CHECK(kind!='building' OR building_id IS NULL),
 CHECK((total IS NULL AND occupied IS NULL) OR (kind='parking' AND total IS NOT NULL AND occupied IS NOT NULL AND total>=0 AND occupied BETWEEN 0 AND total))
);
CREATE UNIQUE INDEX place_code ON places (coalesce(building_id,''),lower(code));
CREATE INDEX place_type ON places(kind,category);
CREATE INDEX place_parent ON places(building_id);
CREATE TABLE saved (
 user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE, place_id text NOT NULL REFERENCES places ON DELETE CASCADE,
 PRIMARY KEY(user_id,place_id)
);
CREATE TABLE timetable (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 subject text NOT NULL, faculty text NOT NULL DEFAULT '', room_id text NOT NULL,
 room_kind text GENERATED ALWAYS AS ('room'::text) STORED,
 FOREIGN KEY(room_id,room_kind) REFERENCES places(id,kind) ON DELETE RESTRICT,
 day int NOT NULL CHECK(day BETWEEN 0 AND 6), starts time NOT NULL, ends time NOT NULL CHECK(ends>starts),
 UNIQUE(user_id,day,starts)
);
CREATE INDEX classes_room ON timetable(room_id);
CREATE TABLE announcements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL, body text NOT NULL,
 audience text NOT NULL DEFAULT 'all' CHECK(audience IN ('all','student','faculty')),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE activity (
 id serial PRIMARY KEY, actor_id uuid REFERENCES users ON DELETE SET NULL,
 action text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE parking_records (
 id serial PRIMARY KEY, place_id text NOT NULL REFERENCES places ON DELETE CASCADE, total int, occupied int,
 actor_id uuid REFERENCES users ON DELETE SET NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX parking_history ON parking_records(place_id,created_at);
CREATE TABLE attempts (key text PRIMARY KEY, hits int NOT NULL, expires timestamptz NOT NULL);
