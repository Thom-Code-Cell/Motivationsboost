import 'server-only';
import { randomUUID } from 'node:crypto';
import { databasePool } from './postgres';
import { commercialAiBudgetLimit, monthlyAiBudget } from './ai-budget-limit';
import { hasCurrentCreditCapacity } from './payrexx-credit-funding';
import { hasActivePaidPass, PaidPassRequired, reserveCredits, restoreCredits } from './ai-credits';
import { chfMicrosPerCredit, maximumCostPerCreditMicros } from '@/lib/plans';

export class AiSpendBlocked extends Error {}
export class DuplicateAiRequest extends Error {}

type CreditCharge = {
  credits: number;
  sandbox: boolean;
  startCreditEligible?: boolean;
  requiresPaidPass?: boolean;
  starterOnly?: boolean;
  feature?: 'match' | 'web_job_search';
  action?: 'evidence' | 'chat' | 'dossier';
  internalSearch?: boolean;
};

export { commercialAiBudgetLimit } from "./ai-budget-limit";

export async function reserveAiSpend(userId: string, requestId: string, amount: number, charge?: CreditCharge) {
  return reserveSpend(userId, requestId, amount, charge);
}

export function reserveProductionAiSmoke(userId: string, requestId: string, amount: number) {
  if (amount > 10_000) throw new AiSpendBlocked();
  return reserveSpend(userId, requestId, amount, undefined, true);
}

async function reserveSpend(userId: string, requestId: string, amount: number,
  charge?: CreditCharge, productionSmoke = false) {
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 10_000_000) throw new AiSpendBlocked();
  if (charge && (!Number.isSafeInteger(charge.credits) || charge.credits <= 0 ||
      amount > charge.credits * Math.min(chfMicrosPerCredit, maximumCostPerCreditMicros))) {
    throw new AiSpendBlocked();
  }
  const commercial = productionSmoke || (charge && !charge.sandbox);
  const limit = commercial ? commercialAiBudgetLimit() : 10_000_000;
  if (limit < amount) throw new AiSpendBlocked();
  const db = await databasePool().connect();
  const id = randomUUID();
  try {
    await db.query('BEGIN');
    let productMonth: string | null = null;
    if (commercial) {
      const result = await db.query<{ month: string }>("SELECT date_trunc('month', now() AT TIME ZONE 'Europe/Zurich')::date::text AS month");
      productMonth = result.rows[0].month;
      await db.query('INSERT INTO ai_product_spend (month) VALUES ($1) ON CONFLICT DO NOTHING', [productMonth]);
    }
    if (productMonth) await db.query('SELECT 1 FROM ai_product_spend WHERE month = $1 FOR UPDATE', [productMonth]);
    const activeLimit = productMonth ? (await monthlyAiBudget(db, productMonth)).limitMicros : limit;
    const inserted = await db.query(
      `INSERT INTO ai_spend_reservations (id, user_id, request_id, reserved_micros, product_month)
       VALUES ($1, $2, $3, $4, $5) ON CONFLICT (user_id, request_id) DO NOTHING RETURNING id`,
      [id, userId, requestId, amount, productMonth],
    );
    if (!inserted.rowCount) throw new DuplicateAiRequest();
    const reserved = productMonth ? await db.query(
      `UPDATE ai_product_spend SET committed_micros = committed_micros + $1
       WHERE month = $2 AND NOT halted AND committed_micros + $1 <= $3`, [amount, productMonth, activeLimit],
    ) : await db.query(
      `UPDATE ai_spend_budget SET committed_micros = committed_micros + $1
       WHERE id = 'internal-test' AND NOT halted AND committed_micros + $1 <= 10000000`,
      [amount],
    );
    if (!reserved.rowCount) throw new AiSpendBlocked();
    if (productionSmoke) {
      const committedSales = await db.query(
        "SELECT 1 FROM payment_orders WHERE NOT sandbox AND status IN ('pending', 'gateway-created', 'paid') LIMIT 1",
      );
      if (committedSales.rowCount) throw new AiSpendBlocked();
    }
    if (charge) {
      if (charge.feature === 'web_job_search') {
        // The same transaction covers idempotency, the lifetime pilot cap and the credit.
        const cap = await db.query(`
          UPDATE brave_job_search_pilot SET attempts = attempts + 1
          WHERE id AND attempts < 200 RETURNING attempts`);
        if (!cap.rowCount) throw new AiSpendBlocked();
        const recent = await db.query(`
          SELECT 1 FROM ai_spend_reservations
          WHERE user_id = $1 AND request_feature = 'web_job_search' AND created_at >= now() - interval '1 day'
          HAVING count(*) >= 12 OR max(created_at) >= now() - interval '1 minute'`, [userId]);
        if (recent.rowCount) throw new AiSpendBlocked();
      }
      if (charge.requiresPaidPass && !await hasActivePaidPass(db, userId)) throw new PaidPassRequired();
      const source = charge.internalSearch && charge.feature === 'web_job_search' && !charge.sandbox
        ? null
        : await reserveCredits(db, userId, id, charge.credits, charge.sandbox, charge.startCreditEligible, charge.starterOnly);
      if (source === 'start') {
        const { rowCount } = await db.query(`
          SELECT 1 FROM ai_spend_reservations WHERE user_id = $1 AND created_at >= now() - interval '5 minutes'
          OFFSET 8 LIMIT 1`, [userId]);
        if (rowCount || !await hasCurrentCreditCapacity(db, 0, activeLimit)) throw new AiSpendBlocked();
      }
      if (charge.action) await db.query(
        'UPDATE ai_spend_reservations SET action = $2, starter_credit = $3 WHERE id = $1',
        [id, charge.action, source === 'start'],
      );
      if (charge.feature) await db.query('UPDATE ai_spend_reservations SET request_feature = $2 WHERE id = $1', [id, charge.feature]);
    }
    await db.query('COMMIT');
    return id;
  } catch (error) {
    await db.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    db.release();
  }
}

export async function settleAiSpend(id: string, actual: number | undefined, returnCredits = actual === 0) {
  const db = await databasePool().connect();
  try {
    await db.query('BEGIN');
    const { rows: [scope] } = await db.query<{ product_month: string | null }>(
      'SELECT product_month::text FROM ai_spend_reservations WHERE id = $1', [id]);
    if (scope?.product_month) await db.query('SELECT 1 FROM ai_product_spend WHERE month = $1 FOR UPDATE', [scope.product_month]);
    else await db.query("SELECT 1 FROM ai_spend_budget WHERE id = 'internal-test' FOR UPDATE");
    const reservation = await db.query<{ reserved_micros: number; actual_micros: number | null; product_month: string | null; starter_credit: boolean }>(
      'SELECT reserved_micros, actual_micros, product_month::text, starter_credit FROM ai_spend_reservations WHERE id = $1 FOR UPDATE', [id],
    );
    const row = reservation.rows[0];
    if (row && returnCredits && (!row.starter_credit || (actual === 0 && (row.actual_micros === null || row.actual_micros === 0)))) {
      const restored = await db.query(`UPDATE ai_spend_reservations SET credits_restored = true
        WHERE id = $1 AND NOT credits_restored RETURNING id`, [id]);
      if (restored.rowCount) await restoreCredits(db, id);
    }
    if (row?.actual_micros === null && actual !== undefined) {
      if (!Number.isSafeInteger(actual) || actual < 0 || actual > row.reserved_micros) {
        if (row.product_month) await db.query('UPDATE ai_product_spend SET halted = true WHERE month = $1', [row.product_month]);
        else await db.query("UPDATE ai_spend_budget SET halted = true WHERE id = 'internal-test'");
        if (Number.isSafeInteger(actual) && actual > row.reserved_micros && actual <= 2_147_483_647) {
          await db.query('UPDATE ai_spend_reservations SET actual_micros = reserved_micros, cost_overrun_micros = $2 WHERE id = $1',
            [id, actual - row.reserved_micros]);
        }
      } else {
        const release = row.reserved_micros - actual;
        if (row.product_month) await db.query('UPDATE ai_product_spend SET committed_micros = committed_micros - $1 WHERE month = $2', [release, row.product_month]);
        else await db.query("UPDATE ai_spend_budget SET committed_micros = committed_micros - $1 WHERE id = 'internal-test'", [release]);
        await db.query('UPDATE ai_spend_reservations SET actual_micros = $2 WHERE id = $1', [id, actual]);
      }
    }
    await db.query('COMMIT');
  } catch (error) {
    await db.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    db.release();
  }
}
