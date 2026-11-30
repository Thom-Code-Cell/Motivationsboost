import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod/v3';
import { budgetPolicy, usesPayrexxBudgetStatements } from './ai-budget-limit';
import { livePayrexxReconciliationConfiguration } from './payrexx-checkout-config';
import { databasePool } from './postgres';

const payoutSummary = z.object({
  uuid: z.union([z.string().regex(/^[A-Za-z0-9_-]{1,64}$/), z.number().int().nonnegative()]).transform(String),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}(?:$|[T ])/).transform(value => value.slice(0, 10)),
  status: z.string(),
  currency: z.string(),
  amount: z.number().int().safe(),
});
type PayoutSummary = z.infer<typeof payoutSummary>;

const transfer = z.object({
  type: z.string(),
  transaction: z.object({
    uuid: z.union([z.string(), z.number().int()]).transform(String),
    originalTransactionUuid: z.union([z.string(), z.number().int()]).nullish().transform(value => value == null ? null : String(value)),
  }).nullish(),
});
type Transfer = z.infer<typeof transfer>;

export function attributablePayout(payout: PayoutSummary, transfers: Transfer[], ownPayments: ReadonlySet<string>) {
  if (payout.currency !== 'CHF' || payout.status !== 'sent' || !transfers.length) return null;
  let matched = false;
  for (const entry of transfers) {
    if (['payout', 'payout-fee'].includes(entry.type) && !entry.transaction) continue;
    if (!['transaction','transaction-reversal','dispute','dispute-reversal','adjustment','manual-adjustment'].includes(entry.type) || !entry.transaction) return null;
    const original = entry.transaction.originalTransactionUuid ?? entry.transaction.uuid;
    if (!ownPayments.has(original)) return null;
    matched = true;
  }
  // The authenticated payout total is the amount after all payout charges.
  // A shared payout or an unallocated adjustment needs accounting evidence.
  return matched ? payout.amount : null;
}

const pageSize = 100;
const detailsSchema = z.object({ transfers: z.array(transfer) });

async function payrexxPayoutData(config: { instance: string; key: string }, path: string, offset: number) {
  const url = new URL('https://api.payrexx.com/v1.19/Payout/' + path);
  url.search = new URLSearchParams({
    instance: config.instance, limit: String(pageSize), offset: String(offset), orderByDate: 'DESC',
  }).toString();
  const response = await fetch(url, {
    headers: { 'X-API-KEY': config.key, Accept: 'application/json' },
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) throw new Error('Payrexx settlement data unavailable');
  return z.object({ status: z.literal('success'), data: z.unknown() }).parse(await response.json()).data;
}

export async function refreshAiRevenue() {
  if (!budgetPolicy().revenueBps || !usesPayrexxBudgetStatements()) return;
  const config = livePayrexxReconciliationConfiguration();
  if (!config) return;
  await syncPayrexxAiRevenue(config);
}

export async function syncPayrexxAiRevenue(config: { instance: string; key: string; pspId: number }) {
  const pool = databasePool();
  const { rows: [context] } = await pool.query<{ month: string; started_at: string; observed_at: string }>(`
    SELECT date_trunc('month', now() AT TIME ZONE 'Europe/Zurich')::date::text AS month,
      now()::text AS started_at, COALESCE(
        (SELECT revenue_observed_at::text FROM ai_product_spend
         WHERE month = date_trunc('month', now() AT TIME ZONE 'Europe/Zurich')::date), '') AS observed_at`);
  if (context.observed_at && Date.now() - Date.parse(context.observed_at) < 5 * 60_000) return;
  const { rows: orders } = await pool.query<{ id: string; status: string; amount: number; reversed_this_month: boolean }>(`
    SELECT payrexx_transaction_id AS id, status, amount,
      status IN ('refunded','chargeback') AND date_trunc('month', updated_at AT TIME ZONE 'Europe/Zurich')::date = $2
        AS reversed_this_month FROM payment_orders
    WHERE NOT sandbox AND live_psp_id = $1 AND currency = 'CHF' AND accepted_terms_at IS NOT NULL
      AND status IN ('paid','refunded','chargeback') AND payrexx_transaction_id IS NOT NULL`, [config.pspId, context.month]);
  const known = new Set(orders.map(order => order.id));
  const reversed = new Map(orders.filter(order => order.reversed_this_month).map(order => [order.id, order.amount]));
  const stillPaid = new Set(orders.filter(order => order.status === 'paid').map(order => order.id));
  const relevant = new Map<string, PayoutSummary>();
  for (let page = 0; ; page++) {
    if (page === 10) throw new Error('Payrexx payout scan incomplete');
    const summaries = z.array(payoutSummary).parse(await payrexxPayoutData(config, '', page * pageSize));
    if (summaries.some((payout, index) => index > 0 && payout.date > summaries[index - 1].date)) {
      throw new Error('Payrexx payout order unverified');
    }
    for (const payout of summaries.filter(item => item.date.startsWith(context.month.slice(0, 7)))) {
      if (relevant.has(payout.uuid)) throw new Error('Payrexx payout scan changed during pagination');
      relevant.set(payout.uuid, payout);
    }
    if (summaries.length < pageSize || summaries.at(-1)!.date < context.month) break;
  }
  const postings: { key: string; minor: number }[] = [];
  for (const payout of relevant.values()) {
    if (payout.status !== 'sent' || payout.currency !== 'CHF') continue;
    const transfers: Transfer[] = [];
    for (let page = 0; ; page++) {
      if (page === 25) throw new Error('Payrexx payout details incomplete');
      const response = await payrexxPayoutData(config, payout.uuid + '/details', page * pageSize);
      const raw = Array.isArray(response) && response.length === 1 ? response[0] : response;
      const details = detailsSchema.parse(raw).transfers;
      transfers.push(...details);
      if (details.length < pageSize) break;
    }
    const minor = attributablePayout(payout, transfers, known);
    if (minor === null) continue;
    const hasReversedSale = transfers.some(entry => entry.type === 'transaction' &&
      entry.transaction && !stillPaid.has(entry.transaction.uuid));
    if (hasReversedSale && minor > 0) continue;
    for (const { type, transaction } of transfers) {
      if (transaction && (type === 'transaction-reversal' || type === 'dispute')) {
        reversed.delete(transaction.originalTransactionUuid ?? transaction.uuid);
      }
    }
    if (minor !== 0) postings.push({ key: 'payrexx-ai-payout:' + payout.uuid, minor });
  }
  for (const [id, amount] of reversed) {
    postings.push({ key: 'payrexx-ai-payout:reversal:' + createHash('sha256').update(id).digest('hex'), minor: -amount });
  }
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query('INSERT INTO ai_product_spend (month) VALUES ($1) ON CONFLICT DO NOTHING', [context.month]);
    const updated = await db.query(`UPDATE ai_product_spend SET revenue_observed_at = $2
      WHERE month = $1 AND (revenue_observed_at IS NULL OR revenue_observed_at < $2)
      RETURNING month`, [context.month, context.started_at]);
    if (updated.rowCount) {
      await db.query("DELETE FROM product_economic_postings WHERE month = $1 AND starts_with(source_key, 'payrexx-ai-payout:')", [context.month]);
      for (const entry of postings) {
        await db.query(`INSERT INTO product_economic_postings (source_key, month, plan, category, amount_micros, verified_for_ai_budget)
          VALUES ($1, $2, 'portfolio', $3, $4, true)
          ON CONFLICT (source_key) DO UPDATE SET month = excluded.month, category = excluded.category,
            amount_micros = excluded.amount_micros`,
        [entry.key, context.month, entry.minor > 0 ? 'net_sales' : 'refund', (BigInt(Math.abs(entry.minor)) * BigInt(10_000)).toString()]);
      }
    }
    await db.query('COMMIT');
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}
