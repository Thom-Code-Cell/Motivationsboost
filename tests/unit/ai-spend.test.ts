import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { commercialTextModel, maximumLetterCostChfMicros, providerUsageCost, textCostChfMicros, previewTextModel } from '@/lib/ai-spend';

const mocks = vi.hoisted(() => ({ pool: undefined as Pool | undefined }));
vi.mock('@/lib/server/postgres', () => ({ databasePool: () => mocks.pool }));
import { AiSpendBlocked, DuplicateAiRequest, reserveAiSpend, settleAiSpend } from '@/lib/server/ai-spend-store';
import { canFundOneTimePayrexxOrder } from '@/lib/server/payrexx-credit-funding';
import { monthlyAiBudget } from '@/lib/server/ai-budget-limit';
import { callOpenAI } from '@/lib/server/openai-client';
import { creditBalance, InsufficientCredits } from '@/lib/server/ai-credits';
import { readAdminMetrics, recordMarginWarning } from '@/lib/server/admin-telemetry';
import { BraveUnavailable, searchBraveJobs } from '@/lib/server/brave-job-search';
import { recordAiError, recordAuthenticatedTelemetry } from '@/lib/server/product-telemetry';

it('books the standard uncached token rates and rejects invalid usage reports', () => {
  expect(providerUsageCost({ input_tokens: 1000, output_tokens: 1000 })).toBe(6600);
  expect(providerUsageCost({ input_tokens: -1, output_tokens: 10 })).toBeUndefined();
  expect(providerUsageCost({ input_tokens: 1000, output_tokens: 1000 }, previewTextModel)).toBe(2200);
  expect(maximumLetterCostChfMicros('😀', 'x', previewTextModel)).toBe(4508);
  expect(maximumLetterCostChfMicros('😀', 'x')).toBe(textCostChfMicros(2053, 2048));
});

it('blocks unreserved legacy transports before any network call', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  try {
    await expect(callOpenAI('/responses', {})).rejects.toThrow('keine Kostenreservierung');
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

it('does not dispatch any paid transport at or after approval expiry', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  vi.stubEnv('MOTIVATIONS_PAID_AI_ENABLED', 'true');
  vi.stubEnv('MOTIVATIONS_AI_PRICE_APPROVED_UNTIL', new Date().toISOString());
  try {
    await expect(callOpenAI('/responses', {}, 'existing-receipt')).rejects.toMatchObject({ code: 'approval_expired' });
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});

const connection = process.env.MOTIVATIONS_E2E_DATABASE_URL;
describe.skipIf(!connection)('PostgreSQL spend reservations', () => {
  const schema = 'spend_test_' + randomUUID().replaceAll('-', '');
  let coordinator: Pool;
  beforeAll(async () => {
    const url = new URL(connection!);
    if (url.hostname !== '127.0.0.1' || url.protocol !== 'postgresql:' || url.pathname !== '/motivationsboost_e2e') {
      throw new Error('The spend test requires isolated loopback PostgreSQL.');
    }
    coordinator = new Pool({ connectionString: connection });
    await coordinator.query(`CREATE SCHEMA ${schema}`);
    // The tiny fixtures measure reservation logic and do not need PostgreSQL JIT compilation.
    mocks.pool = new Pool({ connectionString: connection, options: `-c search_path=${schema} -c jit=off` });
    await mocks.pool.query('CREATE TABLE "user" (id text PRIMARY KEY, "emailVerified" boolean NOT NULL DEFAULT false, "createdAt" timestamptz NOT NULL DEFAULT now())');
    await mocks.pool.query("INSERT INTO \"user\" (id) VALUES ('synthetic-1'), ('synthetic-2')");
    for (const file of ['001_app_data.sql', '004_payrexx_orders.sql', '007_ai_spend_reservations.sql', '008_payrexx_entitlement_reference.sql', '009_payrexx_sandbox_checkout.sql', '012_credit_and_product_costs.sql', '014_payrexx_weekly_production.sql', '015_payrexx_credit_packs.sql', '016_payrexx_subscription_ledger.sql', '017_free_start_credits.sql', '018_free_credit_debits.sql', '019_product_telemetry.sql', '021_job_search_pilot.sql', '022_guide_attribution.sql']) {
      await mocks.pool.query(readFileSync(`migrations/${file}`, 'utf8'));
    }
  });
  afterAll(async () => {
    await mocks.pool?.end();
    if (coordinator) {
      await coordinator.query(`DROP SCHEMA ${schema} CASCADE`);
      await coordinator.end();
    }
  });

  it('holds the shared ceiling under parallel reservations and books each result once', async () => {
    const requestId = randomUUID();
    const receipt = await reserveAiSpend('synthetic-1', requestId, 4_000_000);
    await expect(reserveAiSpend('synthetic-1', requestId, 4_000_000)).rejects.toBeInstanceOf(DuplicateAiRequest);
    const parallel = await Promise.allSettled(Array.from({ length: 4 }, () =>
      reserveAiSpend('synthetic-2', randomUUID(), 2_000_000)));
    expect(parallel.filter(result => result.status === 'fulfilled')).toHaveLength(3);
    expect(parallel.find(result => result.status === 'rejected')).toMatchObject({ reason: expect.any(AiSpendBlocked) });
    await Promise.all([settleAiSpend(receipt, 125), settleAiSpend(receipt, 125)]);
    const committed = await mocks.pool!.query('SELECT committed_micros FROM ai_spend_budget');
    expect(Number(committed.rows[0].committed_micros)).toBe(6_000_125);
    const next = await reserveAiSpend('synthetic-1', randomUUID(), 50_000);
    await settleAiSpend(next, 60_000);
    await expect(reserveAiSpend('synthetic-2', randomUUID(), 1)).rejects.toBeInstanceOf(AiSpendBlocked);
  });

  it('uses only verified credits, keeps commercial spend separate and reverses a definite no-cost attempt once', async () => {
    vi.stubEnv('MOTIVATIONS_PRODUCT_AI_MONTHLY_LIMIT_MICROS', '');
    await expect(reserveAiSpend('synthetic-1', randomUUID(), 29_000, { credits: 3, sandbox: false })).rejects.toBeInstanceOf(AiSpendBlocked);
    vi.stubEnv('MOTIVATIONS_PRODUCT_AI_MONTHLY_LIMIT_MICROS', '1000000');
    try {
      const paid = randomUUID();
      await mocks.pool!.query(`INSERT INTO payment_orders
        (reference_id,user_id,plan,amount,currency,status,payrexx_transaction_id,accepted_terms_at)
        VALUES ($1,'synthetic-1','weekly',890,'CHF','paid','verified-weekly',now())`, [paid]);
      await mocks.pool!.query(`INSERT INTO ai_entitlements (user_id,plan,starts_at,ends_at,status,payment_reference)
        VALUES ('synthetic-1','weekly',now() - interval '1 day',now() + interval '6 days','active',$1)`, [paid]);
      expect(await creditBalance('synthetic-1', true)).toBe(0);
      expect(await creditBalance('synthetic-2', false)).toBe(0);
      const requests = await Promise.allSettled(Array.from({ length: 8 }, () =>
        reserveAiSpend('synthetic-1', randomUUID(), 29_000, { credits: 3, sandbox: false })));
      const receipts = requests.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
      expect(receipts).toHaveLength(6);
      expect(requests.filter(result => result.status === 'rejected').map(result => result.reason))
        .toEqual([expect.any(InsufficientCredits), expect.any(InsufficientCredits)]);
      expect(await creditBalance('synthetic-1', false)).toBe(2);
      await Promise.all([settleAiSpend(receipts[0], 0), settleAiSpend(receipts[0], 0)]);
      expect(await creditBalance('synthetic-1', false)).toBe(5);
      expect(Number((await mocks.pool!.query('SELECT committed_micros FROM ai_product_spend')).rows[0].committed_micros)).toBe(145_000);
      await mocks.pool!.query("UPDATE payment_orders SET status = 'refunded' WHERE reference_id = $1", [paid]);
      expect(await creditBalance('synthetic-1', false)).toBe(0);
      await expect(reserveAiSpend('synthetic-1', randomUUID(), 30_001, { credits: 3, sandbox: false })).rejects.toBeInstanceOf(AiSpendBlocked);
      await Promise.all(receipts.slice(1).map(receipt => settleAiSpend(receipt, 0)));
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('awards a verified FREE account once under concurrent requests and restores failed actions once', async () => {
    const db = mocks.pool!;
    await db.query(`UPDATE "user" SET "emailVerified" = true WHERE id = 'synthetic-2'`);
    vi.stubEnv('MOTIVATIONS_PRODUCT_AI_MONTHLY_LIMIT_MICROS', '1000000');
    vi.stubEnv('PUBLIC_SITE_LAUNCHED', 'true');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://motivationsboost.th-analytica.com');
    const charge = { credits: 3, sandbox: false, action: 'evidence' } as const;
    try {
      expect(await creditBalance('synthetic-1', false)).toBe(0);
      expect(await creditBalance('synthetic-2', false)).toBe(3);
      const requests = await Promise.allSettled(Array.from({ length: 6 }, () =>
        reserveAiSpend('synthetic-2', randomUUID(), 9000, charge)));
      const receipts = requests.flatMap(request => request.status === 'fulfilled' ? [request.value] : []);
      expect(receipts).toHaveLength(1);
      expect(await creditBalance('synthetic-2', false)).toBe(0);
      await settleAiSpend(receipts[0], undefined, true);
      expect(await creditBalance('synthetic-2', false)).toBe(0);
      await Promise.all([settleAiSpend(receipts[0], 0, true), settleAiSpend(receipts[0], 0, true)]);
      expect(await creditBalance('synthetic-2', false)).toBe(3);
      const requestId = randomUUID();
      const success = await reserveAiSpend('synthetic-2', requestId, 9000, charge);
      await settleAiSpend(success, 450, false);
      await expect(reserveAiSpend('synthetic-2', requestId, 9000, charge)).rejects.toBeInstanceOf(DuplicateAiRequest);
      expect(await creditBalance('synthetic-2', false)).toBe(0);
      expect((await db.query('SELECT action, starter_credit, actual_micros FROM ai_spend_reservations WHERE id = $1', [success])).rows[0])
        .toEqual({ action: 'evidence', starter_credit: true, actual_micros: 450 });
    } finally {
      // Keep scenarios independent, including the report expectations below.
      await db.query('DELETE FROM ai_free_start_credit_redemptions WHERE user_id = $1', ['synthetic-2']);
      await db.query('DELETE FROM ai_free_start_credit_debits WHERE user_id = $1', ['synthetic-2']);
      await db.query("DELETE FROM ai_spend_reservations WHERE action = 'evidence' AND user_id = 'synthetic-2'");
      await db.query('UPDATE ai_product_spend SET committed_micros = 0');
      vi.unstubAllEnvs();
    }
  });

  it('caps partial FREE spending under parallel requests and keeps credits consumed after a billed failure', async () => {
    const db = mocks.pool!;
    await db.query('INSERT INTO "user" (id, "emailVerified") VALUES ($1, true)', ['synthetic-free-chat']);
    vi.stubEnv('MOTIVATIONS_PRODUCT_AI_MONTHLY_LIMIT_MICROS', '1000000');
    vi.stubEnv('PUBLIC_SITE_LAUNCHED', 'true');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://motivationsboost.th-analytica.com');
    const charge = { credits: 1, sandbox: false, action: 'chat', starterOnly: true } as const;
    try {
      await expect(reserveAiSpend('synthetic-free-chat', randomUUID(), 10_001, charge)).rejects.toBeInstanceOf(AiSpendBlocked);
      const requests = await Promise.allSettled(Array.from({ length: 8 }, () =>
        reserveAiSpend('synthetic-free-chat', randomUUID(), 10_000, charge)));
      const receipts = requests.flatMap(request => request.status === 'fulfilled' ? [request.value] : []);
      expect(receipts).toHaveLength(3);
      expect(await creditBalance('synthetic-free-chat', false)).toBe(0);
      await settleAiSpend(receipts[0], 9900, true);
      await settleAiSpend(receipts[0], 0, true);
      await settleAiSpend(receipts[1], undefined, true);
      expect(await creditBalance('synthetic-free-chat', false)).toBe(0);
      await settleAiSpend(receipts[2], 0, true);
      expect(await creditBalance('synthetic-free-chat', false)).toBe(1);
    } finally {
      await db.query('DELETE FROM ai_free_start_credit_debits WHERE user_id = $1', ['synthetic-free-chat']);
      await db.query('DELETE FROM ai_spend_reservations WHERE user_id = $1', ['synthetic-free-chat']);
      await db.query('DELETE FROM "user" WHERE id = $1', ['synthetic-free-chat']);
      await db.query('UPDATE ai_product_spend SET committed_micros = 0');
      vi.unstubAllEnvs();
    }
  });

  it('aggregates anonymous events and surfaces below-target product margins in the private metrics snapshot', async () => {
    const db = mocks.pool!;
    vi.stubEnv('NEXT_PUBLIC_MOTIVATIONS_INTERNAL_TELEMETRY_ENABLED', 'true');
    vi.stubEnv('BETTER_AUTH_SECRET', 'synthetic-secret-for-telemetry-only-123');
    vi.stubEnv('MOTIVATIONS_VERCEL_ANALYTICS_TOKEN', '');
    try {
      await recordAuthenticatedTelemetry('active', 'synthetic-1');
      await recordAuthenticatedTelemetry('active', 'synthetic-1');
      await recordAuthenticatedTelemetry('review_export', 'synthetic-1');
      await recordAiError();
      await db.query(`
        INSERT INTO product_economic_postings (source_key, month, plan, category, amount_micros) VALUES
        ('synthetic-metrics-revenue', date_trunc('month', now() AT TIME ZONE 'Europe/Zurich'), 'weekly', 'net_sales', 10000000),
        ('synthetic-metrics-cost', date_trunc('month', now() AT TIME ZONE 'Europe/Zurich'), 'weekly', 'payment_fee', 4000000),
        ('synthetic-metrics-infra', date_trunc('month', now() AT TIME ZONE 'Europe/Zurich'), 'portfolio', 'infrastructure', 500000),
        ('synthetic-metrics-search', date_trunc('month', now() AT TIME ZONE 'Europe/Zurich'), 'portfolio', 'search', 120000),
        ('synthetic-metrics-fixed', date_trunc('month', now() AT TIME ZONE 'Europe/Zurich'), 'portfolio', 'shared_fixed', 100000)`);
      await db.query("INSERT INTO product_guide_attribution (user_id,topic,completed_check) VALUES ('synthetic-1','cv',true)");
      await recordMarginWarning();
      await recordMarginWarning();
      const data = await readAdminMetrics();
      expect(data.activity.today).toBe('1');
      expect(data.functions).toEqual(expect.arrayContaining([{ event: 'review_export', total: '1' }, { event: 'ai_error', total: '1' }]));
      expect(data.alerts).toEqual(expect.arrayContaining(['weekly', 'portfolio']));
      expect(data.functions).toContainEqual({ event: 'margin_below_target', total: '2' });
      expect(data.traffic).toEqual({ status: 'unconfigured' });
      expect(data.guides).toEqual([{topic:'cv',signups:'1',after_check:'1',starter_credits:'0',buyers:'0',gross_cents:'0'}]);
      expect(data.economics.find(row => row.plan === 'portfolio')).toMatchObject({
        search_booked_chf_micros: '120000', infrastructure_chf_micros: '500000',
        result_after_shared_chf_micros: '5280000', operator_closed: false,
      });
      expect(JSON.stringify(data)).not.toContain('synthetic-1');
    } finally {
      await db.query("DELETE FROM product_economic_postings WHERE source_key LIKE 'synthetic-metrics-%'");
      await db.query("DELETE FROM product_guide_attribution WHERE user_id='synthetic-1'");
      await db.query('DELETE FROM product_active_daily');
      await db.query('DELETE FROM product_telemetry_daily');
      vi.unstubAllEnvs();
    }
  });

  it('scales only from verified net postings for the chosen month within the expressly approved ceiling', async () => {
    const db = mocks.pool!;
    const month = '2098-10-01';
    const next = '2098-11-01';
    vi.stubEnv('MOTIVATIONS_PRODUCT_AI_MONTHLY_LIMIT_MICROS', '10000000');
    vi.stubEnv('MOTIVATIONS_AI_APPROVED_REVENUE_BPS', '1000');
    vi.stubEnv('MOTIVATIONS_AI_APPROVED_CEILING_MICROS', '100000000');
    try {
      expect((await monthlyAiBudget(db, month)).limitMicros).toBe(10_000_000);
      vi.stubEnv('MOTIVATIONS_AI_SCALING_APPROVED', 'true');
      expect((await monthlyAiBudget(db, month)).limitMicros).toBe(10_000_000);
      await db.query(`INSERT INTO product_economic_postings
        (source_key,month,plan,category,amount_micros,verified_for_ai_budget) VALUES
        ('synthetic-gross',$1,'weekly','net_sales',1000000000,true),
        ('synthetic-fee',$1,'weekly','payment_fee',25000000,true),
        ('unverified-gross',$2,'weekly','net_sales',1000000000,false),
        ('late-refund',$2,'weekly','refund',40000000,true)`, [month, next]);
      expect(await monthlyAiBudget(db, month)).toMatchObject({ netMicros: '975000000', limitMicros: 100_000_000 });
      expect(await monthlyAiBudget(db, next)).toMatchObject({ netMicros: '-40000000', limitMicros: 10_000_000 });
      await db.query("UPDATE product_economic_postings SET amount_micros = 300000000 WHERE source_key = 'synthetic-fee'");
      expect((await monthlyAiBudget(db, month)).limitMicros).toBe(80_000_000);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('serializes competing sales and pauses FREE redemptions while paid commitments occupy the budget', async () => {
    const db = mocks.pool!;
    vi.stubEnv('MOTIVATIONS_PRODUCT_AI_MONTHLY_LIMIT_MICROS', '200000');
    vi.stubEnv('PUBLIC_SITE_LAUNCHED', 'true');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://motivationsboost.th-analytica.com');
    const users = ['synthetic-sale-1', 'synthetic-sale-2'];
    await db.query('INSERT INTO "user" (id, "emailVerified") SELECT unnest($1::text[]), true', [users]);
    const references = users.map(() => randomUUID());
    try {
      const admitted = await Promise.all(users.map(async (user, index) => {
        const client = await db.connect();
        try {
          await client.query('BEGIN');
          const allowed = await canFundOneTimePayrexxOrder(client, 'weekly');
          if (allowed) await client.query(`INSERT INTO payment_orders
            (reference_id, user_id, plan, amount, currency, status, accepted_terms_at, live_psp_id)
            VALUES ($1, $2, 'weekly', 890, 'CHF', 'pending', now(), 44)`, [references[index], user]);
          await client.query('COMMIT');
          return allowed;
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        } finally {
          client.release();
        }
      }));
      expect(admitted.filter(Boolean)).toHaveLength(1);
      await expect(reserveAiSpend(users[0], randomUUID(), 9000, { credits: 3, sandbox: false, action: 'evidence' }))
        .rejects.toBeInstanceOf(AiSpendBlocked);
      expect(await creditBalance(users[0], false)).toBe(3);
    } finally {
      await db.query('DELETE FROM payment_orders WHERE reference_id = ANY($1::uuid[])', [references]);
      vi.unstubAllEnvs();
    }
  });

  it('shows only the current annual period and records a sub-target portfolio margin from posted costs', async () => {
    const annual = randomUUID();
    const pack = randomUUID();
    await mocks.pool!.query(`INSERT INTO payment_orders
      (reference_id,user_id,plan,amount,currency,status,payrexx_transaction_id,accepted_terms_at)
      VALUES ($1,'synthetic-2','yearly',11900,'CHF','paid','verified-yearly',now()),
        ($2,'synthetic-2','credits_small',990,'CHF','paid','verified-pack',now())`, [annual, pack]);
    await mocks.pool!.query(`INSERT INTO ai_entitlements (user_id,plan,starts_at,ends_at,status,payment_reference)
      VALUES ('synthetic-2','yearly',now() - interval '40 days',now() + interval '300 days','active',$1)`, [annual]);
    await mocks.pool!.query('INSERT INTO ai_credit_usage VALUES ($1,0,60), ($2,0,5)', [annual, pack]);
    expect(await creditBalance('synthetic-2', false)).toBe(95);
    const month = "date_trunc('month', now() AT TIME ZONE 'Europe/Zurich')::date";
    await mocks.pool!.query(`INSERT INTO product_economic_postings (source_key,month,plan,category,amount_micros)
      VALUES ('sale',${month},'weekly','net_sales',10000000), ('support',${month},'portfolio','support',3000000)`);
    vi.stubEnv('MOTIVATIONS_PRODUCT_AI_MONTHLY_LIMIT_MICROS', '1000000');
    const receipt = await reserveAiSpend('synthetic-2', randomUUID(), 29000, { credits: 3, sandbox: false }).finally(() => vi.unstubAllEnvs());
    const report = await mocks.pool!.query(readFileSync('scripts/product-economics.sql', 'utf8'));
    expect(report.rows[0]).toMatchObject({ plan: 'portfolio', status: 'incomplete_ai_cost', operating_margin_pct: '70.00' });
    await settleAiSpend(receipt, 0);
    const settled = await mocks.pool!.query(readFileSync('scripts/product-economics.sql', 'utf8'));
    expect(settled.rows[0]).toMatchObject({ plan: 'portfolio', status: 'below_80_percent', operating_margin_pct: '70.00', operator_closed: false });
  });
  it('keeps internal Brave verification on the production budget without debit and bars the FREE fallback', async () => {
    vi.stubEnv('MOTIVATIONS_PRODUCT_AI_MONTHLY_LIMIT_MICROS', '1000000');
    vi.stubEnv('MOTIVATIONS_METRICS_ADMIN_UIDS', 'web-operator');
    vi.stubEnv('PUBLIC_SITE_LAUNCHED', 'true');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://motivationsboost.th-analytica.com');
    const db = mocks.pool!;
    const provider = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ type: 'search' }));
    vi.stubGlobal('fetch', provider);
    const choices = { role: 'Nurse', place: 'Bern', country: 'CH', language: 'en', consent: true, creditCost: 0 } as const;
    try {
      await db.query('INSERT INTO "user" (id,"emailVerified") VALUES ($1,true), ($2,true)', ['web-operator', 'web-free']);
      expect(await creditBalance('web-free', false)).toBe(3);
      await expect(searchBraveJobs('web-free', randomUUID(), { ...choices, creditCost: 1 }, 'synthetic-brave'))
        .rejects.toBeInstanceOf(InsufficientCredits);
      expect(provider).not.toHaveBeenCalled();
      expect(await creditBalance('web-free', false)).toBe(3);
      await expect(searchBraveJobs('web-operator', randomUUID(), choices, 'synthetic-brave')).resolves.toEqual([]);
      await expect(searchBraveJobs('web-operator', randomUUID(), choices, 'synthetic-brave')).rejects.toBeInstanceOf(AiSpendBlocked);
      expect(provider).toHaveBeenCalledTimes(1);
      const { rows: [spend] } = await db.query(`SELECT product_month::text, actual_micros, starter_credit
        FROM ai_spend_reservations WHERE user_id = 'web-operator'`);
      expect(spend).toMatchObject({ product_month: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), actual_micros: 8000, starter_credit: false });
      const { rows: [budget] } = await db.query('SELECT attempts FROM brave_job_search_pilot');
      expect(budget.attempts).toBe(1);
    } finally {
      await db.query("DELETE FROM ai_spend_reservations WHERE user_id IN ('web-operator','web-free')");
      await db.query('DELETE FROM "user" WHERE id IN ($1,$2)', ['web-operator', 'web-free']);
      await db.query('UPDATE brave_job_search_pilot SET attempts = 0');
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });

  it('atomically caps lifetime web searches and never retries or loses a paid credit on provider failure', async () => {
    vi.stubEnv('MOTIVATIONS_PRODUCT_AI_MONTHLY_LIMIT_MICROS', '1000000');
    const db = mocks.pool!;
    const provider = vi.fn<typeof fetch>().mockRejectedValueOnce(new Error('synthetic timeout'));
    vi.stubGlobal('fetch', provider);
    const choices = { role: 'Nurse', place: 'Bern', country: 'CH', language: 'en', consent: true, creditCost: 1 } as const;
    const order = randomUUID();
    const request = randomUUID();
    try {
      await db.query("INSERT INTO \"user\" (id,\"emailVerified\") VALUES ('web-pilot',true)");
      await db.query(`
        INSERT INTO payment_orders (reference_id,user_id,plan,amount,currency,status,payrexx_transaction_id,accepted_terms_at)
        VALUES ($1,'web-pilot','credits_small',990,'CHF','paid','synthetic-web-pilot',now())`, [order]);
      await db.query('UPDATE brave_job_search_pilot SET attempts = 198');
      expect(await creditBalance('web-pilot', false)).toBe(40);
      await expect(searchBraveJobs('web-pilot', request, choices, 'synthetic-brave')).rejects.toBeInstanceOf(BraveUnavailable);
      await expect(searchBraveJobs('web-pilot', request, choices, 'synthetic-brave')).rejects.toBeInstanceOf(DuplicateAiRequest);
      await expect(searchBraveJobs('web-pilot', randomUUID(), choices, 'synthetic-brave')).rejects.toBeInstanceOf(AiSpendBlocked);
      expect(provider).toHaveBeenCalledTimes(1);
      expect(await creditBalance('web-pilot', false)).toBe(40);
      await db.query("UPDATE ai_spend_reservations SET created_at = now() - interval '2 minutes' WHERE user_id = 'web-pilot'");
      provider.mockResolvedValueOnce(Response.json({ type: 'search', web: { results: [] } }));
      const concurrent = await Promise.allSettled(Array.from({ length: 3 }, () =>
        searchBraveJobs('web-pilot', randomUUID(), choices, 'synthetic-brave')));
      expect(concurrent.filter(result => result.status === 'fulfilled')).toHaveLength(1);
      expect(provider).toHaveBeenCalledTimes(2);
      const [calledUrl, options] = provider.mock.calls[0];
      expect(String(calledUrl)).toContain('Nurse+Bern+job+vacancy');
      expect(options).toMatchObject({ redirect: 'error', cache: 'no-store' });
      expect(await creditBalance('web-pilot', false)).toBe(39);
      const { rows: [budget] } = await db.query('SELECT attempts FROM brave_job_search_pilot');
      expect(budget.attempts).toBe(200);
      const { rows: figures } = await db.query(readFileSync('scripts/product-economics.sql', 'utf8'));
      expect(figures.find(row => row.plan === 'credits_small' && row.search_estimated_chf_micros)).toMatchObject({
        search_estimated_chf_micros: '16000', ai_chf_micros: '0', infrastructure_chf_micros: null,
      });
    } finally {
      await db.query("DELETE FROM ai_credit_debits WHERE payment_reference = $1", [order]);
      await db.query("DELETE FROM ai_spend_reservations WHERE user_id = 'web-pilot'");
      await db.query('DELETE FROM payment_orders WHERE reference_id = $1', [order]);
      await db.query("DELETE FROM \"user\" WHERE id = 'web-pilot'");
      await db.query('UPDATE brave_job_search_pilot SET attempts = 0');
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });
});

it('reserves commercial model costs at standard rates plus regional and FX buffers', () => {
  expect(textCostChfMicros(1000, 1000, commercialTextModel)).toBe(726);
  const reservation = Math.ceil(maximumLetterCostChfMicros('x'.repeat(40000), 'x'.repeat(2000), commercialTextModel, 128) * 1.25);
  expect(reservation).toBeLessThan(30000);

});
