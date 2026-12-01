import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod/v3';
import { telemetryPublicPaths } from '@/lib/site-telemetry';
import { requireAppSession } from './app-session';
import { databasePool } from './postgres';
import { internalTelemetryEnabled } from './product-telemetry';

export async function metricsAdminAllowed() {
  const allowed = (process.env.MOTIVATIONS_METRICS_ADMIN_UIDS ?? '').split(',').map(item => item.trim()).filter(Boolean);
  if (!allowed.length) return false;
  const session = await requireAppSession().catch(() => null);
  return Boolean(session && 'emailVerified' in session.user && session.user.emailVerified && allowed.includes(session.user.id));
}

const count = z.number().int().nonnegative();
const visitsResponse = z.object({ data: z.object({ pageviews: count, visitors: count }) });
const referrersResponse = z.object({ data: z.array(z.object({
  referrerHostname: z.string().nullish(), referrer_hostname: z.string().nullish(), pageviews: count,
})).max(25) });

async function readWebsiteTraffic(month: string, day: string) {
  const token = process.env.MOTIVATIONS_VERCEL_ANALYTICS_TOKEN;
  const projectId = process.env.MOTIVATIONS_VERCEL_ANALYTICS_PROJECT_ID;
  const teamId = process.env.MOTIVATIONS_VERCEL_ANALYTICS_TEAM_ID;
  if (!token || !projectId) return { status: 'unconfigured' as const };
  const filter = telemetryPublicPaths.map(path => "requestPath eq '" + path + "'").join(' or ');
  const baseQuery = new URLSearchParams({ projectId, since: month, until: day, filter });
  async function read(endpoint: 'count' | 'aggregate') {
    const url = new URL('/v1/query/web-analytics/visits/' + endpoint, 'https://api.vercel.com');
    const query = new URLSearchParams(baseQuery);
    if (teamId) query.set('teamId', teamId);
    if (endpoint === 'aggregate') {
      query.set('by', 'referrerHostname');
      query.set('limit', '8');
    }
    url.search = query.toString();
    const response = await fetch(url, {
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(3500), headers: { Authorization: 'Bearer ' + token },
    });
    if (!response.ok) throw new Error('Traffic metrics unavailable');
    return response.json() as Promise<unknown>;
  }
  const [visits, sources] = await Promise.allSettled([read('count'), read('aggregate')]);
  const total = visits.status === 'fulfilled' ? visitsResponse.safeParse(visits.value) : null;
  if (!total?.success) return { status: 'unavailable' as const };
  const refs = sources.status === 'fulfilled' ? referrersResponse.safeParse(sources.value) : null;
  const referrers = refs?.success ? refs.data.data.map(row => {
    const hostname = row.referrerHostname ?? row.referrer_hostname;
    return { source: hostname && /^[a-z0-9.\-]{1,120}$/i.test(hostname) ? hostname : hostname ? 'Weitere' : 'Direkt', pageviews: row.pageviews };
  }) : null;
  return { status: 'available' as const, ...total.data.data, referrers };
}

type EconomicRow = {
  month: string; plan: string; status: string; sales_entries: string; operator_closed: boolean; revenue_chf_micros: string; payment_fee_chf_micros: string;
  fee_entries: string; search_booked_chf_micros: string | null; search_estimated_chf_micros: string | null;
  infrastructure_chf_micros: string | null; result_after_shared_chf_micros: string;
  operations_chf_micros: string; acquisition_chf_micros: string; support_chf_micros: string;
  ai_chf_micros: string; ai_unresolved_chf_micros: string; operating_margin_pct: string | null;
  acquisition_per_new_payer_chf_micros: string | null; revenue_per_transacting_customer_chf_micros: string | null;
  free_ai_cost_per_active_free_user_micros: string | null;
  free_registrations: string | null; verified_free_registrations: string | null;
  converted_free_registrations: string | null; free_verified_conversion_pct: string | null; free_credits_used: string | null;
};

async function economicsSql() {
  return readFile(join(process.cwd(), 'scripts', 'product-economics.sql'), 'utf8');
}

function belowMarginTarget(rows: EconomicRow[], month: string) {
  return rows.filter(item => item.month === month && item.operating_margin_pct !== null &&
    Number(item.operating_margin_pct) < 80 && item.status !== 'no_commercial_data').map(item => item.plan);
}

export async function recordMarginWarning() {
  if (!internalTelemetryEnabled()) return;
  const pool = databasePool();
  const { rows: [period] } = await pool.query<{ month: string; day: string }>(`
    SELECT date_trunc('month', now() AT TIME ZONE 'Europe/Zurich')::date::text AS month,
      (now() AT TIME ZONE 'Europe/Zurich')::date::text AS day
    WHERE NOT EXISTS (
      SELECT 1 FROM product_telemetry_daily WHERE day = (now() AT TIME ZONE 'Europe/Zurich')::date AND event = 'margin_below_target'
    )`);
  if (!period) return;
  const { rows } = await pool.query<EconomicRow>(await economicsSql());
  const alerts = belowMarginTarget(rows, period.month);
  if (alerts.length) await pool.query(`
    INSERT INTO product_telemetry_daily (day, event, total) VALUES ($1, 'margin_below_target', $2)
    ON CONFLICT (day, event) DO NOTHING`, [period.day, alerts.length]);
}

export async function readAdminMetrics() {
  const db = await databasePool().connect();
  let snapshot;
  try {
    await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const { rows: [period] } = await db.query<{ month: string; day: string }>(`
      SELECT date_trunc('month', now() AT TIME ZONE 'Europe/Zurich')::date::text AS month,
        (now() AT TIME ZONE 'Europe/Zurich')::date::text AS day`);
    const { rows: economics } = await db.query<EconomicRow>(await economicsSql());
    const { rows: [counters] } = await db.query<{
      paid_customers: string; free_accounts: string; purchases: string; plan_changes: string; mrr_cents: string; payment_errors: string; gross_per_plan: Record<string, string>;
    }>(`
      WITH confirmed AS (
        SELECT user_id, reference_id, plan, amount, subscription_anchor,
          coalesce(provider_confirmed_at, updated_at) AS booked_at
        FROM payment_orders WHERE NOT sandbox AND status = 'paid' AND currency = 'CHF'
          AND payrexx_transaction_id IS NOT NULL AND accepted_terms_at IS NOT NULL
      ), current_subscriptions AS (
        SELECT DISTINCT ON (subscription.reference_id) subscription.reference_id, anchor.user_id, anchor.plan, paid.amount
        FROM payrexx_subscriptions subscription JOIN confirmed anchor ON anchor.reference_id = subscription.reference_id
        JOIN payrexx_subscription_periods term ON term.subscription_reference = subscription.reference_id
        JOIN confirmed paid ON paid.reference_id = term.order_reference
        WHERE subscription.renewal_enabled AND term.starts_at <= now() AND term.ends_at > now()
        ORDER BY subscription.reference_id, term.ends_at DESC
      ), paying AS (
        SELECT user_id FROM current_subscriptions
        UNION
        SELECT user_id FROM confirmed WHERE booked_at >= ($1::date::timestamp AT TIME ZONE 'Europe/Zurich')
        UNION
        SELECT c.user_id FROM confirmed c JOIN ai_entitlements e ON e.payment_reference = c.reference_id AND e.user_id = c.user_id
        WHERE e.status = 'active' AND now() >= e.starts_at AND now() < e.ends_at
      ), anchor_history AS (
        SELECT plan, booked_at, lag(plan) OVER (PARTITION BY user_id ORDER BY booked_at, reference_id) AS previous_plan
        FROM confirmed WHERE subscription_anchor
      )
      SELECT (SELECT count(*) FROM paying) AS paid_customers,
        (SELECT count(*) FROM "user" u WHERE u."emailVerified" AND NOT EXISTS (SELECT 1 FROM paying p WHERE p.user_id = u.id)) AS free_accounts,
        (SELECT count(*) FROM confirmed WHERE booked_at >= ($1::date::timestamp AT TIME ZONE 'Europe/Zurich')) AS purchases,
        (SELECT coalesce(jsonb_object_agg(plan, gross_cents::text), '{}'::jsonb) FROM (
          SELECT plan, sum(amount) AS gross_cents FROM confirmed
          WHERE booked_at >= ($1::date::timestamp AT TIME ZONE 'Europe/Zurich') GROUP BY plan
        ) gross) AS gross_per_plan,
        (SELECT count(*) FROM anchor_history WHERE booked_at >= ($1::date::timestamp AT TIME ZONE 'Europe/Zurich') AND previous_plan <> plan) AS plan_changes,
        (SELECT round(coalesce(sum(CASE WHEN plan = 'yearly' THEN amount::numeric / 12 ELSE amount END), 0), 2) FROM current_subscriptions) AS mrr_cents,
        (SELECT count(*) FROM payment_orders WHERE NOT sandbox AND status = 'gateway-error'
          AND updated_at >= ($1::date::timestamp AT TIME ZONE 'Europe/Zurich')) AS payment_errors`, [period.month]);
    const { rows: functions } = await db.query<{ event: string; total: string }>(`
      SELECT event, sum(total)::text AS total FROM (
        SELECT event, total FROM product_telemetry_daily WHERE day >= $1::date
        UNION ALL
        SELECT coalesce(request_feature, action, 'legacy'), count(*) FROM ai_spend_reservations
        WHERE product_month = $1::date AND (NOT credits_restored OR request_feature = 'web_job_search') GROUP BY 1
      ) measured GROUP BY event ORDER BY event`, [period.month]);
    const { rows: [activity] } = await db.query<{ today: string }>(
      'SELECT count(*) AS today FROM product_active_daily WHERE day = $1::date', [period.day],
    );
    const { rows: [schema] } = await db.query<{ ready: boolean }>(
      "SELECT to_regclass('product_guide_attribution') IS NOT NULL AS ready");
    const guides = schema.ready ? (await db.query<{
      topic:string; signups:string; after_check:string; starter_credits:string; buyers:string; gross_cents:string;
    }>(`
      WITH audience AS (
        SELECT user_id,topic,completed_check,recorded_at FROM product_guide_attribution
        WHERE recorded_at >= now() - interval '180 days'
      ), paid AS (
        SELECT user_id, sum(amount) AS gross_cents FROM payment_orders
        WHERE NOT sandbox AND status='paid' AND currency='CHF' AND payrexx_transaction_id IS NOT NULL
          AND accepted_terms_at IS NOT NULL
          AND coalesce(provider_confirmed_at,updated_at) >= ($1::date::timestamp AT TIME ZONE 'Europe/Zurich')
        GROUP BY user_id
      ), usage AS (
        SELECT s.user_id, coalesce(sum(d.credits),0) + count(r.spend_id)*3 AS credits
        FROM ai_spend_reservations s LEFT JOIN ai_free_start_credit_debits d ON d.spend_id=s.id
        LEFT JOIN ai_free_start_credit_redemptions r ON r.spend_id=s.id
        WHERE s.product_month=$1::date AND s.starter_credit AND NOT s.credits_restored
        GROUP BY s.user_id
      )
      SELECT topic, count(*) FILTER (WHERE recorded_at >= ($1::date::timestamp AT TIME ZONE 'Europe/Zurich')) AS signups,
        count(*) FILTER (WHERE completed_check AND recorded_at >= ($1::date::timestamp AT TIME ZONE 'Europe/Zurich')) AS after_check,
        coalesce(sum(usage.credits),0) AS starter_credits, count(paid.user_id) AS buyers,
        coalesce(sum(paid.gross_cents),0) AS gross_cents
      FROM audience LEFT JOIN paid USING(user_id) LEFT JOIN usage USING(user_id)
      GROUP BY topic ORDER BY topic`,[period.month])).rows : null;
    await db.query('COMMIT');
    snapshot = { ...period, economics, counters, functions, activity, guides };
  } catch (error) {
    await db.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    db.release();
  }
  const economics = snapshot.economics.filter(item => item.month === snapshot.month);
  const alerts = belowMarginTarget(economics, snapshot.month);
  return { ...snapshot, economics, alerts, collectionEnabled: internalTelemetryEnabled(),
    traffic: await readWebsiteTraffic(snapshot.month, snapshot.day) };
}
