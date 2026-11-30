import 'server-only';
import type { PoolClient } from 'pg';

const initialProductionLimitMicros = 10_000_000;

function unsignedInteger(value: string | undefined) {
  const parsed = value && /^\d+$/.test(value) ? Number(value) : NaN;
  return Number.isSafeInteger(parsed) ? parsed : 0;
}

export function budgetPolicy() {
  const baseMicros = Math.min(unsignedInteger(process.env.MOTIVATIONS_PRODUCT_AI_MONTHLY_LIMIT_MICROS),
    initialProductionLimitMicros);
  const approvedCap = unsignedInteger(process.env.MOTIVATIONS_AI_APPROVED_CEILING_MICROS);
  const approvedShare = unsignedInteger(process.env.MOTIVATIONS_AI_APPROVED_REVENUE_BPS);
  const scaling = baseMicros > 0 && process.env.MOTIVATIONS_AI_SCALING_APPROVED === 'true'
    && approvedCap >= baseMicros && approvedShare > 0 && approvedShare <= 10_000;
  return {
    baseMicros,
    revenueBps: scaling ? approvedShare : 0,
    ceilingMicros: scaling ? approvedCap : initialProductionLimitMicros,
  };
}

export function usesPayrexxBudgetStatements() {
  return process.env.MOTIVATIONS_AI_NET_REVENUE_SOURCE === 'payrexx';
}

export function commercialAiBudgetLimit() {
  return budgetPolicy().baseMicros;
}

export function calculateMonthlyAiBudget(policy: ReturnType<typeof budgetPolicy>, signedNetMicros: bigint) {
  const net = signedNetMicros > 0 ? signedNetMicros : BigInt(0);
  const available = BigInt(policy.baseMicros) + net * BigInt(policy.revenueBps) / BigInt(10_000);
  return available >= BigInt(policy.ceilingMicros) ? policy.ceilingMicros : Number(available);
}

export async function monthlyAiBudget(db: Pick<PoolClient, 'query'>, month: string, report = false) {
  const policy = budgetPolicy();
  let signedNet = BigInt(0);
  if (policy.revenueBps || report) {
    const { rows: [data] } = await db.query<{ net_micros: string; current: boolean }>(`
      SELECT COALESCE(SUM(CASE WHEN category = 'net_sales' THEN amount_micros ELSE -amount_micros END), 0)::text AS net_micros,
        NOT $2 OR EXISTS (SELECT 1 FROM ai_product_spend
          WHERE month = $1 AND revenue_observed_at >= now() - interval '2 hours'
            AND NOT EXISTS (SELECT 1 FROM payment_orders p
              WHERE NOT p.sandbox AND p.live_psp_id IS NOT NULL AND p.status IN ('refunded','chargeback')
                AND p.updated_at > ai_product_spend.revenue_observed_at)) AS current
      FROM product_economic_postings WHERE month = $1
        AND category IN ('net_sales','payment_fee','refund','chargeback')
        AND verified_for_ai_budget
        AND (starts_with(source_key, 'payrexx-ai-payout:') = $2)`, [month, usesPayrexxBudgetStatements()]);
    signedNet = data.current ? BigInt(data.net_micros) : BigInt(0);
  }
  return {
    ...policy,
    netMicros: signedNet.toString(),
    limitMicros: calculateMonthlyAiBudget(policy, signedNet),
  };
}
