BEGIN;
CREATE TABLE IF NOT EXISTS ai_free_start_credit_redemptions (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  spend_id uuid NOT NULL UNIQUE REFERENCES ai_spend_reservations(id)
);
ALTER TABLE ai_spend_reservations
  ADD COLUMN IF NOT EXISTS action text CHECK (action IN ('evidence', 'chat', 'dossier')),
  ADD COLUMN IF NOT EXISTS starter_credit boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS credits_restored boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cost_overrun_micros integer NOT NULL DEFAULT 0 CHECK (cost_overrun_micros >= 0);
ALTER TABLE ai_product_spend ADD COLUMN IF NOT EXISTS revenue_observed_at timestamptz;
ALTER TABLE product_economic_postings
  ADD COLUMN IF NOT EXISTS verified_for_ai_budget boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS product_economic_verified_ai_month
  ON product_economic_postings (month) WHERE verified_for_ai_budget;
REVOKE ALL ON ai_free_start_credit_redemptions FROM PUBLIC;
COMMIT;
