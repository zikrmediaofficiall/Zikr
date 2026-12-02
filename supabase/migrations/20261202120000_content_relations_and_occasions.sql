-- The occasions hub and the content relation layer.
--
-- Two things the owner asked for on 2026-12-02:
--   1. One hub for every Islamic occasion, holiday, fasting day, sacred day and the
--      Hajj/Umrah seasons, in both calendars, with per-user reminders.
--   2. Everything in the site linked to everything related: an ayah to its tafsir,
--      its hadith, its story, its videos and its occasion; a hadith to the verses it
--      cites; an occasion to all of its content; a prophet's story to its ayat,
--      hadith and videos.
--
-- Relations are data, not hand-written markup: one table keyed by (type, id) on both
-- ends, one resolver in the app, and `origin` records whether a row was derived by a
-- rule or curated by an editor.

-- ---------------------------------------------------------------------------
-- Relation layer
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.content_relations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_type text NOT NULL,
  from_id text NOT NULL,
  to_type text NOT NULL,
  to_id text NOT NULL,
  kind text NOT NULL,
  weight integer NOT NULL DEFAULT 0,
  origin text NOT NULL DEFAULT 'auto',
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT content_relations_from_type_check CHECK (from_type = ANY (ARRAY[
    'ayah'::text, 'surah'::text, 'hadith'::text, 'story'::text, 'dua'::text,
    'video'::text, 'occasion'::text, 'prophet'::text, 'tafsir'::text, 'article'::text
  ])),
  CONSTRAINT content_relations_to_type_check CHECK (to_type = ANY (ARRAY[
    'ayah'::text, 'surah'::text, 'hadith'::text, 'story'::text, 'dua'::text,
    'video'::text, 'occasion'::text, 'prophet'::text, 'tafsir'::text, 'article'::text
  ])),
  CONSTRAINT content_relations_kind_check CHECK (kind = ANY (ARRAY[
    'tafsir'::text, 'cites'::text, 'about'::text, 'mentions'::text, 'occasion'::text,
    'video'::text, 'related'::text, 'prophet'::text, 'theme'::text, 'part_of'::text
  ])),
  CONSTRAINT content_relations_origin_check CHECK (origin = ANY (ARRAY['auto'::text, 'curated'::text])),
  CONSTRAINT content_relations_no_self_link CHECK (NOT (from_type = to_type AND from_id = to_id)),
  CONSTRAINT content_relations_unique_edge UNIQUE (from_type, from_id, to_type, to_id, kind)
);

ALTER TABLE public.content_relations ENABLE ROW LEVEL SECURITY;

-- Public read: these rows are links between already-public content.
CREATE POLICY content_relations_public_read ON public.content_relations
  FOR SELECT TO anon, authenticated
  USING (true);

-- Only admins curate. The derivation job writes with the service role, which
-- bypasses RLS, so no write policy is granted here.
CREATE POLICY content_relations_admin_write ON public.content_relations
  FOR ALL TO authenticated
  USING (private.is_admin_user())
  WITH CHECK (private.is_admin_user());

CREATE INDEX IF NOT EXISTS content_relations_from_idx
  ON public.content_relations (from_type, from_id, weight DESC);
CREATE INDEX IF NOT EXISTS content_relations_to_idx
  ON public.content_relations (to_type, to_id, weight DESC);

COMMENT ON TABLE public.content_relations IS
  'One row per edge between two pieces of content. from_id/to_id are canonical keys: ayah "2:255", hadith "<book-slug>:<number>", story slug, video uuid, occasion slug, prophet slug, dua uuid.';

-- ---------------------------------------------------------------------------
-- Occasions hub
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.islamic_occasions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name_ar text NOT NULL,
  name_en text,
  kind text NOT NULL,
  ruling text NOT NULL DEFAULT 'neutral',
  hijri_month integer,
  hijri_day_start integer,
  hijri_day_end integer,
  rule_type text NOT NULL DEFAULT 'fixed',
  rule jsonb NOT NULL DEFAULT '{}'::jsonb,
  practice_ar text,
  practice_en text,
  meaning_ar text,
  meaning_en text,
  sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  rights text NOT NULL DEFAULT 'owned',
  is_recurring boolean NOT NULL DEFAULT true,
  published boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT islamic_occasions_kind_check CHECK (kind = ANY (ARRAY[
    'holiday'::text, 'fasting'::text, 'sacred'::text, 'season'::text, 'event'::text
  ])),
  CONSTRAINT islamic_occasions_ruling_check CHECK (ruling = ANY (ARRAY[
    'obligatory'::text, 'sunnah'::text, 'disliked'::text, 'forbidden'::text, 'neutral'::text
  ])),
  CONSTRAINT islamic_occasions_rule_type_check CHECK (rule_type = ANY (ARRAY[
    'fixed'::text, 'range'::text, 'weekly'::text, 'monthly_range'::text, 'season'::text
  ])),
  CONSTRAINT islamic_occasions_rights_check CHECK (rights = ANY (ARRAY['owned'::text, 'official-embed'::text])),
  CONSTRAINT islamic_occasions_month_check CHECK (hijri_month IS NULL OR (hijri_month BETWEEN 1 AND 12))
);

ALTER TABLE public.islamic_occasions ENABLE ROW LEVEL SECURITY;

CREATE POLICY islamic_occasions_public_read ON public.islamic_occasions
  FOR SELECT TO anon, authenticated
  USING (published);

CREATE POLICY islamic_occasions_admin_write ON public.islamic_occasions
  FOR ALL TO authenticated
  USING (private.is_admin_user())
  WITH CHECK (private.is_admin_user());

CREATE INDEX IF NOT EXISTS islamic_occasions_month_idx
  ON public.islamic_occasions (hijri_month, hijri_day_start, sort_order);

COMMENT ON TABLE public.islamic_occasions IS
  'Every occasion, holiday, fasting day, sacred day and season. rule_type+rule say how to expand it into real dates per Hijri year: fixed (month/day), range (start/end day in a month), weekly (ISO weekdays), monthly_range (days in every month, e.g. the white days 13-15), season.';

CREATE TABLE IF NOT EXISTS public.islamic_occasion_occurrences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  occasion_id uuid NOT NULL REFERENCES public.islamic_occasions(id) ON DELETE CASCADE,
  hijri_year integer NOT NULL,
  gregorian_start date NOT NULL,
  gregorian_end date NOT NULL,
  hijri_label text,
  method text NOT NULL DEFAULT 'umalqura',
  computed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT islamic_occasion_occurrences_key UNIQUE (occasion_id, hijri_year, gregorian_start),
  CONSTRAINT islamic_occasion_occurrences_order_check CHECK (gregorian_end >= gregorian_start)
);

ALTER TABLE public.islamic_occasion_occurrences ENABLE ROW LEVEL SECURITY;

CREATE POLICY islamic_occasion_occurrences_public_read ON public.islamic_occasion_occurrences
  FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY islamic_occasion_occurrences_admin_write ON public.islamic_occasion_occurrences
  FOR ALL TO authenticated
  USING (private.is_admin_user())
  WITH CHECK (private.is_admin_user());

CREATE INDEX IF NOT EXISTS islamic_occasion_occurrences_date_idx
  ON public.islamic_occasion_occurrences (gregorian_start, gregorian_end);
CREATE INDEX IF NOT EXISTS islamic_occasion_occurrences_occasion_idx
  ON public.islamic_occasion_occurrences (occasion_id, hijri_year);

COMMENT ON TABLE public.islamic_occasion_occurrences IS
  'The real dates of an occasion in a given Hijri year. The site, the reminders and the video batches all read this table, so none of them can compute a different date. Umm al-Qura is a calculated calendar; pages state that the observed start can differ by a day.';

CREATE TABLE IF NOT EXISTS public.islamic_occasion_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  occasion_id uuid NOT NULL REFERENCES public.islamic_occasions(id) ON DELETE CASCADE,
  content_type text NOT NULL,
  content_ref text NOT NULL,
  weight integer NOT NULL DEFAULT 0,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT islamic_occasion_content_type_check CHECK (content_type = ANY (ARRAY[
    'quran'::text, 'hadith'::text, 'dua'::text, 'story'::text, 'video'::text, 'article'::text
  ])),
  CONSTRAINT islamic_occasion_content_key UNIQUE (occasion_id, content_type, content_ref)
);

ALTER TABLE public.islamic_occasion_content ENABLE ROW LEVEL SECURITY;

CREATE POLICY islamic_occasion_content_public_read ON public.islamic_occasion_content
  FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY islamic_occasion_content_admin_write ON public.islamic_occasion_content
  FOR ALL TO authenticated
  USING (private.is_admin_user())
  WITH CHECK (private.is_admin_user());

CREATE INDEX IF NOT EXISTS islamic_occasion_content_occasion_idx
  ON public.islamic_occasion_content (occasion_id, content_type, weight DESC);

COMMENT ON TABLE public.islamic_occasion_content IS
  'Which content belongs to an occasion: verse references, hadith refs, dua ids, story slugs, video ids. Drives both the occasion page and the occasion video batches.';

CREATE TABLE IF NOT EXISTS public.user_occasion_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  occasion_id uuid REFERENCES public.islamic_occasions(id) ON DELETE CASCADE,
  custom_date date,
  lead text NOT NULL DEFAULT 'same_day',
  time_of_day time NOT NULL DEFAULT '06:00',
  timezone text NOT NULL DEFAULT 'Africa/Cairo',
  channel text NOT NULL DEFAULT 'both',
  enabled boolean NOT NULL DEFAULT true,
  last_sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_occasion_reminders_lead_check CHECK (lead = ANY (ARRAY['day_before'::text, 'same_day'::text, 'both'::text])),
  CONSTRAINT user_occasion_reminders_channel_check CHECK (channel = ANY (ARRAY['push'::text, 'local'::text, 'both'::text])),
  CONSTRAINT user_occasion_reminders_target_check CHECK (occasion_id IS NOT NULL OR custom_date IS NOT NULL)
);

ALTER TABLE public.user_occasion_reminders ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_occasion_reminders_owner_all ON public.user_occasion_reminders
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS user_occasion_reminders_user_idx
  ON public.user_occasion_reminders (user_id, enabled);

COMMENT ON TABLE public.user_occasion_reminders IS
  'Per-user reminder for an occasion or a one-off date. Stored with the user''s own timezone so a timezone change re-times the notification instead of losing it.';

CREATE TABLE IF NOT EXISTS public.occasion_video_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  occasion_id uuid NOT NULL REFERENCES public.islamic_occasions(id) ON DELETE CASCADE,
  hijri_year integer NOT NULL,
  occurrence_date date NOT NULL,
  planned_publish_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'planned',
  plan jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT occasion_video_batches_status_check CHECK (status = ANY (ARRAY[
    'planned'::text, 'generating'::text, 'ready'::text, 'published'::text, 'failed'::text, 'skipped'::text
  ])),
  CONSTRAINT occasion_video_batches_key UNIQUE (occasion_id, hijri_year, occurrence_date)
);

ALTER TABLE public.occasion_video_batches ENABLE ROW LEVEL SECURITY;

-- Operational rows: admins can inspect, the pipeline writes with the service role.
CREATE POLICY occasion_video_batches_admin_read ON public.occasion_video_batches
  FOR SELECT TO authenticated
  USING (private.is_admin_user());

REVOKE ALL ON public.occasion_video_batches FROM anon;

CREATE INDEX IF NOT EXISTS occasion_video_batches_due_idx
  ON public.occasion_video_batches (status, planned_publish_at);

COMMENT ON TABLE public.occasion_video_batches IS
  'One row per occasion per Hijri year: what will be generated, when it publishes. Keyed on the occurrence so a Hijri shift moves the batch with the date instead of leaving it on a stale Gregorian day.';
