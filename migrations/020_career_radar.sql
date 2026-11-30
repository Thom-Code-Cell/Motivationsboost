BEGIN;
CREATE TABLE IF NOT EXISTS career_radar_subscriptions (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  keywords text NOT NULL CHECK (char_length(keywords) BETWEEN 2 AND 120),
  region text NOT NULL CHECK (char_length(region) <= 120),
  frequency text NOT NULL CHECK (frequency IN ('daily', 'weekly')),
  locale text NOT NULL CHECK (locale IN ('de', 'en', 'fr', 'it')),
  email_opt_in boolean NOT NULL DEFAULT false,
  revision uuid NOT NULL,
  next_check timestamptz NOT NULL DEFAULT now(),
  checked_at timestamptz,
  seen text[] NOT NULL DEFAULT '{}' CHECK (cardinality(seen) <= 150),
  latest jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(latest) = 'array' AND jsonb_array_length(latest) <= 12)
);
CREATE INDEX IF NOT EXISTS career_radar_due_idx ON career_radar_subscriptions (next_check);
REVOKE ALL ON career_radar_subscriptions FROM PUBLIC;
COMMIT;
