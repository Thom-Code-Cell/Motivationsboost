import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { NextRequest } from 'next/server';
import { Pool } from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { approvedSubscriptionTermsVersion } from '@/lib/approved-commercial-terms';
import { PLANS } from '@/lib/plans';

const mocks = vi.hoisted(() => ({ pool: undefined as Pool | undefined }));
vi.mock('@/lib/server/postgres', () => ({ databasePool: () => mocks.pool }));
vi.mock('@/lib/server/openai-client', () => ({ hasCurrentAiApproval: () => true, openAIKeyConfigured: () => true }));
vi.mock('@/lib/server/payrexx-credit-funding', () => ({ canFundPayrexxSubscriptionPeriod: () => true }));
vi.mock('@/lib/server/payrexx-margin', () => ({ coversPayrexxFeesAndAiCredits: () => true }));

import { GET } from '@/app/api/payrexx/subscription/renewal/route';
import { creditBalance } from '@/lib/server/ai-credits';
import { reconcilePendingPayrexxSubscription, requestNextPayrexxSubscriptionCharge } from '@/lib/server/payrexx-subscription-renewal';

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it('rejects missing and invalid cron authorization before accessing any provider or database', async () => {
  vi.stubEnv('CRON_SECRET', 'synthetic-cron-secret');
  const network = vi.fn();
  vi.stubGlobal('fetch', network);
  for (const headers of [new Headers(), new Headers({ authorization: 'Bearer invalid-cron-secret' })]) {
    const request = new NextRequest('https://motivationsboost-preview.vercel.app/api/payrexx/subscription/renewal', { headers });
    expect((await GET(request)).status).toBe(401);
  }
  expect(network).not.toHaveBeenCalled();
});

const connection = process.env.MOTIVATIONS_E2E_DATABASE_URL;
describe.skipIf(!connection)('Payrexx renewal in isolated PostgreSQL', () => {
  const database = 'renewal_test_' + randomUUID().replaceAll('-', '');
  const merchant = { instance: 'isolated-motivationsboost', pspId: 88, key: 'synthetic-key',
    signingKey: 'synthetic-signature', sandbox: false as const, origin: 'https://motivationsboost.th-analytica.com' };
  const anchor = randomUUID();
  const pastOrder = randomUUID();
  let coordinator: Pool;
  let created = false;

  beforeAll(async () => {
    const url = new URL(connection!);
    if (url.protocol !== 'postgresql:' || url.hostname !== '127.0.0.1' || url.pathname !== '/motivationsboost_e2e') {
      throw new Error('The renewal tests require isolated loopback PostgreSQL.');
    }
    coordinator = new Pool({ connectionString: connection });
    await coordinator.query(`CREATE DATABASE ${database}`);
    created = true;
    url.pathname = '/' + database;
    mocks.pool = new Pool({ connectionString: url.toString() });
    await mocks.pool.query('CREATE TABLE "user" (id text PRIMARY KEY, "emailVerified" boolean NOT NULL)');
    for (const file of ['001_app_data.sql', '004_payrexx_orders.sql', '007_ai_spend_reservations.sql', '008_payrexx_entitlement_reference.sql',
      '009_payrexx_sandbox_checkout.sql', '010_payrexx_sandbox_status.sql', '012_credit_and_product_costs.sql', '014_payrexx_weekly_production.sql',
      '015_payrexx_credit_packs.sql', '016_payrexx_subscription_ledger.sql']) {
      await mocks.pool.query(readFileSync(`migrations/${file}`, 'utf8'));
    }
    await mocks.pool.query('INSERT INTO "user" VALUES ($1, true), ($2, true)', ['subscriber', 'other']);
    await mocks.pool.query(`INSERT INTO payment_orders
      (reference_id,user_id,plan,amount,currency,status,live_psp_id,subscription_anchor,accepted_terms_version,accepted_terms_at,
        payrexx_transaction_id,provider_confirmed_at)
      VALUES ($1,'subscriber','monthly',$3,'CHF','gateway-created',88,true,$4,now(),NULL,NULL),
        ($2,'subscriber','monthly',$3,'CHF','paid',88,false,$4,now(),'previous-payment',now() - interval '32 days')`,
    [anchor, pastOrder, PLANS.monthly.amount, approvedSubscriptionTermsVersion]);
    await mocks.pool.query('INSERT INTO payrexx_subscriptions (reference_id,tokenization_id) VALUES ($1,321)', [anchor]);
    await mocks.pool.query(`INSERT INTO payrexx_subscription_periods
      (order_reference,subscription_reference,starts_at,ends_at,charge_requested_at)
      VALUES ($1,$2,now() - interval '32 days',now() - interval '1 day',now() - interval '32 days')`, [pastOrder, anchor]);
  });

  afterAll(async () => {
    await mocks.pool?.end();
    if (created) await coordinator.query(`DROP DATABASE ${database}`);
    await coordinator?.end();
  });

  it('submits once under concurrency and reconciles a timeout before granting exactly one credit period', async () => {
    vi.stubEnv('PAYREXX_MONTHLY_ENABLED', 'true');
    vi.stubEnv('PAYREXX_SUBSCRIPTION_TERMS_VERSION', approvedSubscriptionTermsVersion);
    const provider = vi.fn<typeof fetch>().mockRejectedValueOnce(new Error('synthetic timeout'));
    vi.stubGlobal('fetch', provider);
    const pool = mocks.pool!;
    expect(await creditBalance('subscriber', false)).toBe(0);
    expect((await Promise.all(Array.from({ length: 4 }, () => requestNextPayrexxSubscriptionCharge(merchant)))).sort())
      .toEqual(['none', 'none', 'none', 'requires-reconciliation']);
    expect(provider).toHaveBeenCalledTimes(1);
    const [url, request] = provider.mock.calls[0];
    expect(String(url)).toBe('https://api.payrexx.com/v1.19/Transaction/321/?instance=isolated-motivationsboost');
    const submitted = JSON.parse(String(request?.body));
    expect(submitted).toMatchObject({ amount: PLANS.monthly.amount, referenceId: expect.any(String) });
    expect(await requestNextPayrexxSubscriptionCharge(merchant)).toBe('none');
    expect(provider).toHaveBeenCalledTimes(1);
    expect(await creditBalance('subscriber', false)).toBe(0);
    await pool.query(`UPDATE payrexx_subscription_periods SET charge_requested_at = now() - interval '2 minutes'
      WHERE order_reference = $1`, [submitted.referenceId]);
    const transaction = {
      referenceId: submitted.referenceId, id: 654, uuid: 'synthetic-renewal', status: 'confirmed', mode: 'LIVE',
      pspId: merchant.pspId, preAuthorizationId: 321,
      invoice: { referenceId: anchor, currencyAlpha3: 'CHF', totalAmount: PLANS.monthly.amount,
        originalAmount: PLANS.monthly.amount, refundedAmount: 0, test: false },
    };
    provider.mockResolvedValueOnce(Response.json({ status: 'success', data: [transaction, transaction] }));
    await reconcilePendingPayrexxSubscription(merchant);
    expect(provider).toHaveBeenCalledTimes(2);
    expect(provider.mock.calls[1][1]?.method).toBeUndefined();
    expect(await creditBalance('subscriber', false)).toBe(PLANS.monthly.limit);
    expect(await creditBalance('other', false)).toBe(0);
    expect((await pool.query('SELECT kind FROM payrexx_weekly_notices WHERE order_reference = $1', [submitted.referenceId])).rows)
      .toEqual([{ kind: 'paid' }]);
    expect(await requestNextPayrexxSubscriptionCharge(merchant)).toBe('none');
    expect(provider).toHaveBeenCalledTimes(2);
  });
});
