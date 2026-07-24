-- Riyaz App — Phase 1 Database Schema
-- Run this in the Supabase SQL Editor (https://supabase.com/dashboard → SQL Editor)

-- Enum for day status
CREATE TYPE day_status AS ENUM ('pending', 'complete', 'missed');

-- Weeks table: represents a 7-day accountability period
CREATE TABLE weeks (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  start_date DATE NOT NULL UNIQUE,
  pool_amount NUMERIC(10,2) NOT NULL,
  daily_fraction NUMERIC(10,2) GENERATED ALWAYS AS (pool_amount / 7) STORED,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Days table: one row per day within a week
CREATE TABLE days (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  week_id UUID NOT NULL REFERENCES weeks(id) ON DELETE CASCADE,
  date DATE NOT NULL UNIQUE,
  status day_status DEFAULT 'pending',
  recording_url TEXT,                    -- Supabase Storage path (NOT a public URL)
  recording_duration_seconds INTEGER,
  xp_earned INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Recordings table: permanent log of all uploads
CREATE TABLE recordings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  day_id UUID NOT NULL REFERENCES days(id) ON DELETE CASCADE,
  file_url TEXT NOT NULL,                -- Supabase Storage path
  duration_seconds INTEGER NOT NULL,
  uploaded_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes for common queries
CREATE INDEX idx_days_week_id ON days(week_id);
CREATE INDEX idx_days_date ON days(date);
CREATE INDEX idx_recordings_day_id ON recordings(day_id);

-- RLS is not enabled since this is a single-user app.
-- All database operations go through the service role key server-side.
-- The app itself is protected by a password gate.
