BEGIN;
SET LOCAL lock_timeout = '3s';
CREATE TABLE IF NOT EXISTS product_guide_attribution (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  topic text NOT NULL CHECK (topic IN ('reference','letter','cv','ats','linkedin','over50','change','interview','jobs','human','manage')),
  completed_check boolean NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON product_guide_attribution FROM PUBLIC;
COMMIT;
