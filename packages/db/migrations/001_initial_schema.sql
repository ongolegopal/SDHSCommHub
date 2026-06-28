-- VolunteerHub Initial Schema
-- Run order: 001_initial_schema.sql

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── ENUMS ──────────────────────────────────────────────────────────────────

CREATE TYPE org_role AS ENUM ('org_head', 'org_admin', 'member');
CREATE TYPE program_role AS ENUM ('coordinator', 'program_lead', 'volunteer');
CREATE TYPE program_status AS ENUM ('draft', 'active', 'completed', 'archived');
CREATE TYPE program_type AS ENUM ('virtual', 'in_person', 'hybrid');
CREATE TYPE event_type AS ENUM ('meeting', 'activity', 'travel', 'training');
CREATE TYPE rsvp_status AS ENUM ('attending', 'not_attending', 'undecided');
CREATE TYPE attendance_status AS ENUM ('present', 'absent', 'not_recorded');
CREATE TYPE task_status AS ENUM ('open', 'in_progress', 'done');
CREATE TYPE message_type AS ENUM ('text', 'image', 'file', 'system', 'broadcast');
CREATE TYPE call_status AS ENUM ('initiated', 'answered', 'missed', 'ended');

-- ─── ORGANIZATIONS ───────────────────────────────────────────────────────────

CREATE TABLE organizations (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        TEXT NOT NULL,
  logo_url    TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── USERS ───────────────────────────────────────────────────────────────────

CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id        UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  phone         TEXT UNIQUE,
  email         TEXT UNIQUE,
  avatar_url    TEXT,
  org_role      org_role NOT NULL DEFAULT 'member',
  push_token    TEXT,                          -- Expo push token
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT phone_or_email CHECK (phone IS NOT NULL OR email IS NOT NULL)
);

CREATE INDEX idx_users_org ON users(org_id);
CREATE INDEX idx_users_phone ON users(phone);
CREATE INDEX idx_users_email ON users(email);

-- ─── OTP / AUTH TOKENS ───────────────────────────────────────────────────────

CREATE TABLE auth_otps (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  identifier  TEXT NOT NULL,        -- phone or email
  otp_hash    TEXT NOT NULL,        -- bcrypt hash of the 6-digit OTP
  expires_at  TIMESTAMPTZ NOT NULL,
  used        BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_otps_identifier ON auth_otps(identifier);

-- ─── PROGRAMS ────────────────────────────────────────────────────────────────

CREATE TABLE programs (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id        UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  description   TEXT,
  type          program_type NOT NULL DEFAULT 'in_person',
  status        program_status NOT NULL DEFAULT 'draft',
  location      TEXT,
  latitude      DOUBLE PRECISION,
  longitude     DOUBLE PRECISION,
  created_by    UUID NOT NULL REFERENCES users(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_programs_org ON programs(org_id);
CREATE INDEX idx_programs_status ON programs(status);

-- ─── PROGRAM MEMBERSHIPS ─────────────────────────────────────────────────────

CREATE TABLE program_memberships (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  program_id  UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role        program_role NOT NULL DEFAULT 'volunteer',
  team_id     UUID,                -- set after teams table created; FK added below
  joined_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(program_id, user_id)
);

CREATE INDEX idx_memberships_program ON program_memberships(program_id);
CREATE INDEX idx_memberships_user ON program_memberships(user_id);

-- ─── TEAMS ───────────────────────────────────────────────────────────────────

CREATE TABLE teams (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  program_id    UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  description   TEXT,              -- team responsibility
  lead_user_id  UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_teams_program ON teams(program_id);

-- Back-fill FK now that teams table exists
ALTER TABLE program_memberships
  ADD CONSTRAINT fk_membership_team
  FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE SET NULL;

-- ─── TEAM TASKS ──────────────────────────────────────────────────────────────

CREATE TABLE team_tasks (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_id       UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  program_id    UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  title         TEXT NOT NULL,
  description   TEXT,
  assigned_by   UUID NOT NULL REFERENCES users(id),
  due_date      DATE,
  status        task_status NOT NULL DEFAULT 'open',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_team_tasks_team ON team_tasks(team_id);
CREATE INDEX idx_team_tasks_status ON team_tasks(status);

-- ─── TEAM SUB-TASKS ──────────────────────────────────────────────────────────

CREATE TABLE team_sub_tasks (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_task_id  UUID NOT NULL REFERENCES team_tasks(id) ON DELETE CASCADE,
  title         TEXT NOT NULL,
  assignee_id   UUID REFERENCES users(id) ON DELETE SET NULL,
  status        task_status NOT NULL DEFAULT 'open',
  due_date      DATE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sub_tasks_task ON team_sub_tasks(team_task_id);
CREATE INDEX idx_sub_tasks_assignee ON team_sub_tasks(assignee_id);

-- ─── INVITE LINKS ────────────────────────────────────────────────────────────

CREATE TABLE invites (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  program_id  UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  invited_by  UUID NOT NULL REFERENCES users(id),
  identifier  TEXT NOT NULL,     -- phone or email of invitee
  token       TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(24), 'hex'),
  role        program_role NOT NULL DEFAULT 'volunteer',
  accepted    BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at  TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '7 days',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_invites_token ON invites(token);
CREATE INDEX idx_invites_program ON invites(program_id);

-- ─── EVENTS ──────────────────────────────────────────────────────────────────

CREATE TABLE events (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  program_id      UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  title           TEXT NOT NULL,
  description     TEXT,
  type            event_type NOT NULL DEFAULT 'activity',
  starts_at       TIMESTAMPTZ NOT NULL,
  ends_at         TIMESTAMPTZ,
  location        TEXT,
  latitude        DOUBLE PRECISION,
  longitude       DOUBLE PRECISION,
  geo_fence_radius_m INTEGER DEFAULT 200,
  virtual_link    TEXT,
  requires_travel BOOLEAN NOT NULL DEFAULT FALSE,
  rsvp_deadline   TIMESTAMPTZ,
  created_by      UUID NOT NULL REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_events_program ON events(program_id);
CREATE INDEX idx_events_starts_at ON events(starts_at);

-- ─── RSVP CUSTOM QUESTIONS ───────────────────────────────────────────────────

CREATE TABLE rsvp_questions (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id    UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  question    TEXT NOT NULL,
  sort_order  INTEGER NOT NULL DEFAULT 0
);

-- ─── RSVPs ───────────────────────────────────────────────────────────────────

CREATE TABLE rsvps (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id              UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id               UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status                rsvp_status NOT NULL DEFAULT 'undecided',
  travel_mode           TEXT,
  arrival_at            TIMESTAMPTZ,
  departure_at          TIMESTAMPTZ,
  accommodation_needed  BOOLEAN,
  dietary_notes         TEXT,
  notes                 TEXT,
  submitted_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(event_id, user_id)
);

CREATE INDEX idx_rsvps_event ON rsvps(event_id);
CREATE INDEX idx_rsvps_user ON rsvps(user_id);

CREATE TABLE rsvp_custom_answers (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  rsvp_id      UUID NOT NULL REFERENCES rsvps(id) ON DELETE CASCADE,
  question_id  UUID NOT NULL REFERENCES rsvp_questions(id) ON DELETE CASCADE,
  answer       TEXT
);

-- ─── ATTENDANCE ──────────────────────────────────────────────────────────────

CREATE TABLE attendance_sessions (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id        UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  opened_by       UUID NOT NULL REFERENCES users(id),
  opens_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closes_at       TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_att_sessions_event ON attendance_sessions(event_id);

CREATE TABLE attendance_records (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id  UUID NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status      attendance_status NOT NULL DEFAULT 'not_recorded',
  marked_by   UUID REFERENCES users(id),
  marked_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(session_id, user_id)
);

CREATE INDEX idx_att_records_session ON attendance_records(session_id);
CREATE INDEX idx_att_records_user ON attendance_records(user_id);

-- ─── MESSAGES (program channel) ──────────────────────────────────────────────

CREATE TABLE messages (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  program_id  UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  user_id     UUID REFERENCES users(id) ON DELETE SET NULL,
  content     TEXT NOT NULL,
  type        message_type NOT NULL DEFAULT 'text',
  file_url    TEXT,
  pinned      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_messages_program ON messages(program_id);
CREATE INDEX idx_messages_created ON messages(program_id, created_at DESC);

-- ─── TEAM MESSAGES (team sub-channel) ────────────────────────────────────────

CREATE TABLE team_messages (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_id     UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  user_id     UUID REFERENCES users(id) ON DELETE SET NULL,
  content     TEXT NOT NULL,
  type        message_type NOT NULL DEFAULT 'text',
  file_url    TEXT,
  pinned      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_team_messages_team ON team_messages(team_id);
CREATE INDEX idx_team_messages_created ON team_messages(team_id, created_at DESC);

-- ─── MEETINGS ────────────────────────────────────────────────────────────────

CREATE TABLE meetings (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  program_id  UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  event_id    UUID REFERENCES events(id) ON DELETE SET NULL,
  started_by  UUID NOT NULL REFERENCES users(id),
  started_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at    TIMESTAMPTZ,
  raw_notes   TEXT,
  ai_summary  JSONB,             -- { summary, decisions[], action_items[] }
  posted      BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX idx_meetings_program ON meetings(program_id);

-- ─── ACTION ITEMS ────────────────────────────────────────────────────────────

CREATE TABLE action_items (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  meeting_id  UUID REFERENCES meetings(id) ON DELETE CASCADE,
  program_id  UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  assignee_id UUID REFERENCES users(id) ON DELETE SET NULL,
  due_date    DATE,
  status      task_status NOT NULL DEFAULT 'open',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_action_items_program ON action_items(program_id);
CREATE INDEX idx_action_items_assignee ON action_items(assignee_id);
CREATE INDEX idx_action_items_status ON action_items(status);

-- ─── VIDEO CALL LOGS ─────────────────────────────────────────────────────────

CREATE TABLE call_logs (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  program_id      UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  initiated_by    UUID NOT NULL REFERENCES users(id),
  call_type       TEXT NOT NULL DEFAULT '1on1',  -- '1on1' | 'group'
  room_id         TEXT,                           -- Daily.co room name
  status          call_status NOT NULL DEFAULT 'initiated',
  participant_count INTEGER DEFAULT 0,
  started_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at        TIMESTAMPTZ,
  duration_secs   INTEGER
);

CREATE INDEX idx_call_logs_program ON call_logs(program_id);

-- (schema_migrations table is managed by migrate.js)
