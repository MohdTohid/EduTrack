CREATE TABLE email_credentials (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE email_sessions (
  hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES email_credentials(user_id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX email_sessions_user ON email_sessions(user_id);
--> statement-breakpoint
CREATE INDEX email_sessions_expiry ON email_sessions(expires);
--> statement-breakpoint
CREATE TABLE email_attempts (
  scope TEXT PRIMARY KEY,
  hits INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
