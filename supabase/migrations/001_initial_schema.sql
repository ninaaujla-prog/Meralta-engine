-- ============================================================
-- Meralta Development Engine — Initial Schema
-- ============================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- Auth: email whitelist (enforced via RLS + trigger)
-- ============================================================
CREATE TABLE allowed_emails (
  email text PRIMARY KEY,
  display_name text NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

INSERT INTO allowed_emails (email, display_name) VALUES
  ('smriti@meraltafilms.com', 'Smriti'),
  ('nina.aujla@meraltafilms.com', 'Ananda'),
  ('maya@meraltafilms.com', 'Maya');

-- Block sign-ups from non-whitelisted emails
CREATE OR REPLACE FUNCTION check_email_whitelist()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM allowed_emails WHERE email = NEW.email
  ) THEN
    RAISE EXCEPTION 'Email % is not authorized for this application.', NEW.email;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER enforce_email_whitelist
  BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION check_email_whitelist();

-- ============================================================
-- User profiles (mirrors auth.users, adds display info)
-- ============================================================
CREATE TABLE user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  display_name text NOT NULL,
  avatar_color text DEFAULT '#6366f1',
  created_at timestamptz DEFAULT now() NOT NULL
);

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO user_profiles (id, email, display_name)
  SELECT NEW.id, NEW.email, ae.display_name
  FROM allowed_emails ae WHERE ae.email = NEW.email;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================================
-- Seeds (raw inputs from Seed Inbox)
-- ============================================================
CREATE TABLE seeds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  url text,
  raw_text text,
  submitted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  submitted_at timestamptz DEFAULT now() NOT NULL,
  processed_at timestamptz,
  status text DEFAULT 'pending' NOT NULL
    CHECK (status IN ('pending', 'processing', 'processed', 'failed')),
  error_message text
);

-- ============================================================
-- Generation batches (Monday drops, mid-week hot adds, manual)
-- ============================================================
CREATE TABLE generation_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('monday_drop', 'midweek_hot', 'manual', 'seed_processing')),
  triggered_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  status text DEFAULT 'pending' NOT NULL
    CHECK (status IN ('pending', 'running', 'complete', 'failed')),
  market_intel_summary text,
  concepts_generated integer DEFAULT 0,
  trigger_job_id text,
  created_at timestamptz DEFAULT now() NOT NULL,
  completed_at timestamptz
);

-- ============================================================
-- Concepts — the core entity
-- ============================================================
CREATE TABLE concepts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Origin & sibling tracking
  sibling_group_id uuid,            -- shared across angle siblings
  sibling_role text DEFAULT 'primary'
    CHECK (sibling_role IN ('primary', 'angle_b', 'angle_c', 'angle_d')),
  source_seed_id uuid REFERENCES seeds(id) ON DELETE SET NULL,
  generation_batch_id uuid REFERENCES generation_batches(id) ON DELETE SET NULL,

  -- Pipeline stage (mirrors Operating Manual + slate sheet)
  stage text NOT NULL DEFAULT 'triage'
    CHECK (stage IN ('triage', 'viability', 'development', 'pitching', 'in_prep', 'delivered', 'shelved', 'pass')),

  -- ─── Stage 1: Core Pitch Fields (Section 6 of brief) ─────
  title text NOT NULL,
  logline text,
  seed_text text,
  seed_url text,
  why_now text,
  theme text,
  format text
    CHECK (format IN ('feature_doc', 'limited_series', 'ongoing_series', 'anthology', 'reality', 'hybrid', NULL)),
  episode_count text,
  runtime text,
  tone text,
  access_required text,
  access_difficulty text CHECK (access_difficulty IN ('low', 'medium', 'high', NULL)),
  visual_approach text,
  potential_buyers jsonb DEFAULT '[]'::jsonb,  -- [{buyer, reason}]
  comparables text,
  competitive_flag text,
  smriti_flag boolean DEFAULT false,
  smriti_flag_reason text,
  confidence_score integer CHECK (confidence_score >= 1 AND confidence_score <= 10),
  next_steps text,

  -- ─── Slate Sheet Fields (Section 9.2) ─────────────────────
  priority text,
  genre text,
  partners text,
  director text,
  writer_showrunner text,
  point_exec uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  status_and_action_items text,
  legal_status text,
  target_distributor text,
  pitch_deck_url text,
  story_doc_url text,

  -- ─── Triage Recommendation ────────────────────────────────
  triage_recommendation text CHECK (triage_recommendation IN ('advance', 'shelve', 'kill', NULL)),
  triage_top_confirms text,  -- top 3 things to confirm if advancing

  -- ─── Stage 2: Viability Fields ────────────────────────────
  viability_access_rating text CHECK (viability_access_rating IN ('low', 'medium', 'high', NULL)),
  viability_archival_assets text,
  viability_ip_rights text,
  viability_competitive_intel text,
  viability_buyer_landscape jsonb DEFAULT '[]'::jsonb,  -- [{buyer, rank, reason}]
  viability_budget_considerations text,
  viability_recommendation text CHECK (viability_recommendation IN ('green_light', 'conditional', 'pass', NULL)),
  viability_researched_at timestamptz,

  -- ─── Stage 3: Development / Treatment Fields ──────────────
  treatment_logline text,
  treatment_synopsis text,
  treatment_key_characters text,
  treatment_narrative_structure text,
  treatment_visual_approach text,
  treatment_comparables text,
  treatment_market_positioning text,
  treatment_drafted_at timestamptz,

  -- ─── UI / Display ─────────────────────────────────────────
  is_hot boolean DEFAULT false,

  -- ─── Timestamps ───────────────────────────────────────────
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX concepts_stage_idx ON concepts(stage);
CREATE INDEX concepts_sibling_group_idx ON concepts(sibling_group_id) WHERE sibling_group_id IS NOT NULL;
CREATE INDEX concepts_generation_batch_idx ON concepts(generation_batch_id);
CREATE INDEX concepts_point_exec_idx ON concepts(point_exec);
CREATE INDEX concepts_created_at_idx ON concepts(created_at DESC);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER concepts_updated_at
  BEFORE UPDATE ON concepts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- Concept actions (full audit trail)
-- ============================================================
CREATE TABLE concept_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  concept_id uuid NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action text NOT NULL
    CHECK (action IN (
      'advance', 'need_more_info', 'reframe', 'shelve', 'kill',
      'assign_point_exec', 'stage_change', 'viability_complete',
      'treatment_drafted', 'outreach_drafted'
    )),
  payload jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX concept_actions_concept_idx ON concept_actions(concept_id);

-- ============================================================
-- Concept notes (threaded, attributed, realtime)
-- ============================================================
CREATE TABLE concept_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  concept_id uuid NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX concept_notes_concept_idx ON concept_notes(concept_id);

-- ============================================================
-- Standing Ideas Library
-- ============================================================
CREATE TABLE standing_ideas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  format text,
  target_buyers text,
  status text DEFAULT 'looking_for_talent' NOT NULL,
  point_exec uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  last_brief_at timestamptz,
  last_brief_content jsonb,  -- {talent_news, anchor_stories, competitive_activity, refined_logline}
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

CREATE TRIGGER standing_ideas_updated_at
  BEFORE UPDATE ON standing_ideas
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Seed the four standing ideas from the brief
INSERT INTO standing_ideas (title, description, format, target_buyers, status) VALUES
  (
    'Celebrity Unique POV / Physical Challenge',
    'Talent takes on physical challenges they are NOT equipped for. Limitless-style. Looking for talent plug-in.',
    'limited_series',
    'NatGeo, CNN, Disney+',
    'looking_for_talent'
  ),
  (
    'Memorabilia Format',
    'Reverse-engineer from objects/artifacts. Need someone to write an anchor article. Agent should proactively scan for IP/articles.',
    'feature_doc',
    'TBD',
    'looking_for_anchor'
  ),
  (
    'Lesbian Makeover / Husband Format',
    'MG is point. Agent tracks talent.',
    'reality',
    'TBD',
    'looking_for_talent'
  ),
  (
    'Medical Mysteries / Untold-for-Apple',
    'Find the right anchor case. Apple TV+ target.',
    'limited_series',
    'Apple TV+',
    'looking_for_anchor_case'
  );

-- ============================================================
-- Do Not Regenerate list
-- ============================================================
CREATE TABLE do_not_regenerate (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  reason text NOT NULL CHECK (reason IN ('active_development', 'passed', 'killed')),
  original_concept_id uuid REFERENCES concepts(id) ON DELETE SET NULL,
  added_at timestamptz DEFAULT now() NOT NULL
);

-- Seed current active slate (from brief Section 5.5)
INSERT INTO do_not_regenerate (title, reason) VALUES
  ('Air India Flight 171', 'active_development'),
  ('Mischa Barton', 'active_development'),
  ('ElliQ', 'active_development'),
  ('Harvard-Westlake', 'active_development'),
  ('Andrea Yates', 'active_development'),
  ('Surrogacy/Arcadia', 'active_development'),
  ('Trad Life', 'active_development'),
  ('MMA Matrix Fight Night', 'active_development'),
  ('Dear Aunty', 'active_development'),
  ('Dakshana', 'active_development'),
  ('Data Farms/Austin', 'active_development'),
  ('My Friend Daisy', 'active_development'),
  ('Parker', 'active_development'),
  ('$4M GF Experience', 'active_development'),
  ('Temu', 'active_development'),
  ('Carmen Mejia', 'active_development'),
  ('Idol Thief', 'active_development'),
  ('Masterclass: Parenting', 'active_development');

-- ============================================================
-- Market Intel feed
-- ============================================================
CREATE TABLE market_intel (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  week_of date NOT NULL,
  summary text,
  items jsonb DEFAULT '[]'::jsonb,
    -- [{headline, source, url, relevance, buyer, genre, date}]
  standing_ideas_updates jsonb DEFAULT '{}'::jsonb,
    -- {standing_idea_id: {talent_news, anchor_stories, competitive, refined_logline}}
  competitive_flags jsonb DEFAULT '[]'::jsonb,
    -- [{active_concept_title, flag, detail, source_url}]
  generation_batch_id uuid REFERENCES generation_batches(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

-- ============================================================
-- Taste Profile (Smriti's editable AI-derived taste model)
-- ============================================================
CREATE TABLE taste_profile (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version integer DEFAULT 1 NOT NULL,
  derived_from text,
  profile_content text NOT NULL,
  is_active boolean DEFAULT true,
  last_edited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

CREATE TRIGGER taste_profile_updated_at
  BEFORE UPDATE ON taste_profile
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Seed initial taste profile derived from the brief
INSERT INTO taste_profile (profile_content, derived_from) VALUES (
  'Smriti Mundhra — Director Taste Profile

CORE SENSIBILITY
Smriti is drawn to stories that examine how popular culture both mirrors and shapes collective memory. Her lens is intimate, humanist, and structurally rigorous — she makes films about systems failing women, but through individual stories, never abstractions.

SUBJECT MATTER SHE CONNECTS WITH
- Identity, diaspora, and cultural reinvention
- Power structures and the people caught inside them
- Celebrity and cultural iconography — especially figures whose public image diverges sharply from private truth (Mischa Barton is the template: cultural memory, fallen idol, reclamation)
- South Asian / immigrant experience, but not exoticized
- Womanhood and the social contracts that constrain it
- Institutions: legal, religious, educational, familial

TONE
- Warm but unsparing. Empathetic but not sentimental.
- Allows complexity and contradiction in subjects
- Visually thoughtful — not fly-on-the-wall, a constructed aesthetic point of view
- Structural ambition: not afraid of fragmented timelines, dual narratives, or unconventional access strategies

PAST WORK (anchor references)
Indian Matchmaking, The Romantics, A Suitable Girl, St. Louis Superman, I Am Ready Warden

FLAG YES when
- A singular directorial POV is required (not packageable for a generic director)
- Celebrity/cultural-figure portrait at her level (Mischa template: Martha Stewart, Tyra Banks tier)
- Story sits at the intersection of pop culture and cultural memory
- Identity, diaspora, reinvention, power, systems failing women
- Her specific voice elevates it above a generic prestige treatment

FLAG NO when
- The concept is format/packaging-driven with no specific directorial angle
- Subject matter requires expertise she has not demonstrated
- The story works better as journalism than cinema',
  'Seeded from project brief, Operating Manual references, Mischa Barton letter description, and Smriti filmography'
);

-- ============================================================
-- Row Level Security
-- ============================================================

ALTER TABLE allowed_emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE seeds ENABLE ROW LEVEL SECURITY;
ALTER TABLE generation_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE concepts ENABLE ROW LEVEL SECURITY;
ALTER TABLE concept_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE concept_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE standing_ideas ENABLE ROW LEVEL SECURITY;
ALTER TABLE do_not_regenerate ENABLE ROW LEVEL SECURITY;
ALTER TABLE market_intel ENABLE ROW LEVEL SECURITY;
ALTER TABLE taste_profile ENABLE ROW LEVEL SECURITY;

-- All authenticated users can read/write everything (three-seat flat access model)
CREATE POLICY "authenticated_read" ON allowed_emails FOR SELECT TO authenticated USING (true);
CREATE POLICY "authenticated_all" ON user_profiles FOR ALL TO authenticated USING (true);
CREATE POLICY "authenticated_all" ON seeds FOR ALL TO authenticated USING (true);
CREATE POLICY "authenticated_all" ON generation_batches FOR ALL TO authenticated USING (true);
CREATE POLICY "authenticated_all" ON concepts FOR ALL TO authenticated USING (true);
CREATE POLICY "authenticated_all" ON concept_actions FOR ALL TO authenticated USING (true);
CREATE POLICY "authenticated_all" ON concept_notes FOR ALL TO authenticated USING (true);
CREATE POLICY "authenticated_all" ON standing_ideas FOR ALL TO authenticated USING (true);
CREATE POLICY "authenticated_all" ON do_not_regenerate FOR ALL TO authenticated USING (true);
CREATE POLICY "authenticated_all" ON market_intel FOR ALL TO authenticated USING (true);
CREATE POLICY "authenticated_all" ON taste_profile FOR ALL TO authenticated USING (true);

-- ============================================================
-- Realtime: enable for live board sync
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE concepts;
ALTER PUBLICATION supabase_realtime ADD TABLE concept_notes;
ALTER PUBLICATION supabase_realtime ADD TABLE concept_actions;
ALTER PUBLICATION supabase_realtime ADD TABLE generation_batches;
