BEGIN;
CREATE TABLE IF NOT EXISTS ai_free_start_credit_debits (
  spend_id uuid PRIMARY KEY REFERENCES ai_spend_reservations(id),
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  credits integer NOT NULL CHECK (credits BETWEEN 1 AND 3)
);
CREATE INDEX IF NOT EXISTS ai_free_start_credit_debits_user ON ai_free_start_credit_debits (user_id);
ALTER TABLE ai_spend_reservations ADD COLUMN IF NOT EXISTS request_feature text CHECK (request_feature IN ('match'));
REVOKE ALL ON ai_free_start_credit_debits FROM PUBLIC;
COMMIT;
