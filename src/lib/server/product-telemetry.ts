import 'server-only';
import { createHmac } from 'node:crypto';
import { databasePool } from './postgres';
import type { BrowserTelemetryEvent } from '@/lib/site-telemetry';

export function internalTelemetryEnabled() {
  return process.env.NEXT_PUBLIC_MOTIVATIONS_INTERNAL_TELEMETRY_ENABLED === 'true';
}

export async function recordAuthenticatedTelemetry(event: BrowserTelemetryEvent, userId: string) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || !internalTelemetryEnabled()) return;
  const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const key = createHmac('sha256', secret).update('metrics-active-v1\0' + day + '\0' + userId).digest();
  await databasePool().query(`
    WITH expired AS (
      DELETE FROM product_active_daily WHERE day < $1::date - 35
    ), admitted AS (
      INSERT INTO product_active_daily (day, daily_key, admitted_events)
      VALUES ($1, $2, CASE WHEN $3 = 'active' THEN 0 ELSE 1 END)
      ON CONFLICT (day, daily_key) DO UPDATE
      SET admitted_events = product_active_daily.admitted_events + excluded.admitted_events
      WHERE product_active_daily.admitted_events + excluded.admitted_events <= 100
      RETURNING day
    )
    INSERT INTO product_telemetry_daily (day, event, total)
    SELECT day, $3, 1 FROM admitted WHERE $3 <> 'active'
    ON CONFLICT (day, event) DO UPDATE SET total = product_telemetry_daily.total + 1`, [day, key, event]);
}

export async function recordAiError() {
  if (!internalTelemetryEnabled()) return;
  try {
    await databasePool().query(`
      INSERT INTO product_telemetry_daily (day, event, total)
      VALUES ((now() AT TIME ZONE 'Europe/Zurich')::date, 'ai_error', 1)
      ON CONFLICT (day, event) DO UPDATE SET total = product_telemetry_daily.total + 1`);
  } catch { /* Operational measurement does not change the AI transaction. */ }
}
