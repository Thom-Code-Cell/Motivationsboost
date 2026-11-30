BEGIN;
CREATE TABLE IF NOT EXISTS product_telemetry_daily (
  day date NOT NULL,
  event text NOT NULL CHECK (event IN ('ocr','review_export','application_add','job_search','job_radar','client_error','ai_error','margin_below_target')),
  total bigint NOT NULL DEFAULT 0 CHECK (total >= 0),
  PRIMARY KEY (day, event)
);
CREATE TABLE IF NOT EXISTS product_active_daily (
  day date NOT NULL,
  daily_key bytea NOT NULL CHECK (octet_length(daily_key) = 32),
  admitted_events integer NOT NULL DEFAULT 0 CHECK (admitted_events BETWEEN 0 AND 100),
  PRIMARY KEY (day, daily_key)
);
REVOKE ALL ON product_telemetry_daily, product_active_daily FROM PUBLIC;
COMMIT;
