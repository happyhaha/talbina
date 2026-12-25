-- Talbina Cloud Schema
-- Run this in Supabase Dashboard → SQL Editor

-- Activities
CREATE TABLE activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  name TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT '',
  color TEXT,
  type TEXT NOT NULL CHECK (type IN ('basic', 'reading')),
  is_system BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  archived_at TIMESTAMPTZ
);

ALTER TABLE activities ENABLE ROW LEVEL SECURITY;
CREATE POLICY activities_own ON activities FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

ALTER TABLE activities ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- Sessions
CREATE TABLE activity_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  activity_id UUID REFERENCES activities(id),
  started_at TIMESTAMPTZ NOT NULL,
  stopped_at TIMESTAMPTZ,
  duration_ms BIGINT,
  paused_at TIMESTAMPTZ,
  total_paused_ms BIGINT NOT NULL DEFAULT 0,
  date TEXT NOT NULL
);

ALTER TABLE activity_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY sessions_own ON activity_sessions FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

ALTER TABLE activity_sessions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE activity_sessions ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- Books
CREATE TABLE books (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  title TEXT NOT NULL,
  author TEXT,
  total_pages INTEGER,
  initial_page INTEGER NOT NULL DEFAULT 0,
  current_page INTEGER NOT NULL DEFAULT 0,
  cover_url TEXT,
  status TEXT NOT NULL CHECK (status IN ('reading', 'finished')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ
);

-- Reading diary fields
ALTER TABLE books ADD COLUMN IF NOT EXISTS rating INTEGER;
ALTER TABLE books ADD COLUMN IF NOT EXISTS read_month INTEGER;
ALTER TABLE books ADD COLUMN IF NOT EXISTS read_year INTEGER;
ALTER TABLE books ADD COLUMN IF NOT EXISTS note TEXT;

ALTER TABLE books ENABLE ROW LEVEL SECURITY;
CREATE POLICY books_own ON books FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

ALTER TABLE books ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE books ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- Reading details
CREATE TABLE reading_details (
  session_id UUID PRIMARY KEY REFERENCES activity_sessions(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES books(id),
  start_page INTEGER NOT NULL,
  end_page INTEGER,
  comment TEXT
);

ALTER TABLE reading_details ENABLE ROW LEVEL SECURITY;
CREATE POLICY reading_details_own ON reading_details FOR ALL
  USING (session_id IN (SELECT id FROM activity_sessions WHERE user_id = auth.uid()))
  WITH CHECK (session_id IN (SELECT id FROM activity_sessions WHERE user_id = auth.uid()));

ALTER TABLE reading_details ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE reading_details ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_books_user_deleted ON books (user_id, deleted_at);
CREATE INDEX IF NOT EXISTS idx_sessions_user_deleted ON activity_sessions (user_id, deleted_at);
CREATE INDEX IF NOT EXISTS idx_reading_details_book ON reading_details (book_id);

-- User settings
CREATE TABLE user_settings (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id),
  welcome_seen BOOLEAN NOT NULL DEFAULT false,
  dismissed_hints TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY user_settings_own ON user_settings FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
