BEGIN;
SET LOCAL lock_timeout = '3s';

ALTER TABLE ai_spend_reservations DROP CONSTRAINT IF EXISTS ai_spend_reservations_request_feature_check;
ALTER TABLE ai_spend_reservations ADD CONSTRAINT ai_spend_reservations_request_feature_check
  CHECK (request_feature IN ('match', 'web_job_search')) NOT VALID;

CREATE TABLE IF NOT EXISTS brave_job_search_pilot (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 200)
);
INSERT INTO brave_job_search_pilot (id) VALUES (true) ON CONFLICT DO NOTHING;
REVOKE ALL ON brave_job_search_pilot FROM PUBLIC;

CREATE INDEX IF NOT EXISTS ai_spend_web_job_search_user_time
  ON ai_spend_reservations (user_id, created_at DESC) WHERE request_feature = 'web_job_search';

ALTER TABLE product_economic_postings DROP CONSTRAINT IF EXISTS product_economic_postings_category_check;
ALTER TABLE product_economic_postings ADD CONSTRAINT product_economic_postings_category_check
  CHECK (category IN ('net_sales','refund','chargeback','payment_fee','acquisition','support',
    'operations','shared_fixed','new_paying_customers','search','infrastructure')) NOT VALID;

COMMIT;
