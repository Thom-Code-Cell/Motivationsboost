import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { chfMicrosPerCredit } from '@/lib/plans';
import { monthlyAiBudget } from '@/lib/server/ai-budget-limit';
import { paidCreditObligations, provisionalLiability } from '@/lib/server/payrexx-credit-funding';
import { databasePool } from '@/lib/server/postgres';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const expected = secret ? Buffer.from('Bearer ' + secret) : undefined;
  const supplied = Buffer.from(request.headers.get('authorization') ?? '');
  if (!expected || supplied.length !== expected.length || !timingSafeEqual(expected, supplied)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers });
  }
  const db = await Promise.resolve().then(() => databasePool().connect()).catch(() => null);
  if (!db) return NextResponse.json({ error: 'Budget report unavailable' }, { status: 503, headers });
  try {
    await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const { rows: [period] } = await db.query<{ month: string; committed: string; halted: boolean }>(`
      SELECT current_month.month::text, COALESCE(spend.committed_micros, 0)::text AS committed,
        COALESCE(spend.halted, false) AS halted
      FROM (SELECT date_trunc('month', now() AT TIME ZONE 'Europe/Zurich')::date AS month) current_month
      LEFT JOIN ai_product_spend spend USING (month)`);
    const policy = await monthlyAiBudget(db, period.month, true);
    const paid = await paidCreditObligations(db, period.month);
    const { rows: [schema] } = await db.query<{ ready: boolean }>(
      "SELECT to_regclass('ai_free_start_credit_debits') IS NOT NULL AS ready",
    );
    const { rows: costs } = await db.query(`
      SELECT COALESCE(${schema.ready ? 'request_feature, ' : ''}action, 'legacy') AS action, starter_credit AS free,
        count(*) AS requests,
        COALESCE(SUM(CASE WHEN s.credits_restored THEN 0 ELSE ${schema.ready
          ? 'coalesce((SELECT SUM(f.credits) FROM ai_free_start_credit_debits f WHERE f.spend_id = s.id), (SELECT SUM(p.credits) FROM ai_credit_debits p WHERE p.spend_id = s.id), CASE WHEN s.starter_credit THEN 3 ELSE 0 END)'
          : 'coalesce((SELECT SUM(p.credits) FROM ai_credit_debits p WHERE p.spend_id = s.id), CASE WHEN s.starter_credit THEN 3 ELSE 0 END)'} END), 0) AS credits_used,
        COALESCE(SUM(reserved_micros) FILTER (WHERE actual_micros IS NULL), 0) AS pending_micros,
        COALESCE(SUM(actual_micros::bigint + cost_overrun_micros), 0) AS actual_micros
      FROM ai_spend_reservations s WHERE product_month = $1
      GROUP BY 1, 2 ORDER BY 1, 2`, [period.month]);
    const paidObligationMicros = paid.outstanding * chfMicrosPerCredit + await provisionalLiability(db, period.month);
    await db.query('COMMIT');
    return NextResponse.json({
      month: period.month, ...policy, paidCreditsOutstanding: paid.outstanding, paidObligationMicros,
      committedMicros: Number(period.committed), halted: period.halted, costs,
      freeAvailableMicros: period.halted ? 0 : Math.max(0, policy.limitMicros - Number(period.committed) - paidObligationMicros),
    }, { headers });
  } catch {
    await db.query('ROLLBACK').catch(() => {});
    return NextResponse.json({ error: 'Budget report unavailable' }, { status: 503, headers });
  } finally {
    db.release();
  }
}
