import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { approvedWeeklyTermsVersion } from '@/lib/approved-weekly-terms';
import { approvedCreditPackTermsVersion } from '@/lib/approved-commercial-terms';
import { productOrigin } from '@/lib/public-product';

const mocks = vi.hoisted(() => ({
  session: vi.fn(), query: vi.fn(), connect: vi.fn(), checkoutQuery: vi.fn(), release: vi.fn(),
}));
vi.mock('@/lib/server/app-session', () => ({ requireAppSession: mocks.session }));
vi.mock('@/lib/server/postgres', () => ({ databaseConnectionConfigured: () => Boolean(process.env.DATABASE_URL), databasePool: () => ({ query: mocks.query, connect: mocks.connect }) }));
import { GET, POST } from '@/app/api/payrexx/checkout/route';

const origin = 'https://preview.example.test';
const external = vi.fn();
function request(body: object = { plan: 'weekly', termsVersion: 'sandbox-1', acceptTerms: true }, from = origin) {
  return new NextRequest(origin + '/api/payrexx/checkout', {
    method: 'POST',
    headers: { origin: from, host: 'preview.example.test', 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.stubEnv('VERCEL_ENV', 'preview');
  vi.stubEnv('PAYREXX_WEBHOOK_ENABLED', 'true');
  vi.stubEnv('PAYREXX_WEEKLY_SANDBOX_ENTITLEMENTS_ENABLED', 'true');
  vi.stubEnv('PAYREXX_INSTANCE', 'shared-live');
  vi.stubEnv('PAYREXX_SANDBOX_PSP_ID', '27');
  vi.stubEnv('PAYREXX_SANDBOX_API_KEY', 'test-key');
  vi.stubEnv('PAYREXX_SANDBOX_WEBHOOK_SIGNING_KEY', 'test-signing-key');
  vi.stubEnv('PAYREXX_SANDBOX_TERMS_VERSION', 'sandbox-1');
  vi.stubEnv('DATABASE_URL', 'postgres://database.invalid/preview');
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', origin);
  vi.stubGlobal('fetch', external);
  mocks.session.mockResolvedValue({ user: { id: 'verified-test-user' } });
  mocks.connect.mockResolvedValue({ query: mocks.checkoutQuery, release: mocks.release });
  mocks.query.mockImplementation(async (sql: string) => ({
    rows: [], rowCount: sql.includes('UPDATE payment_orders') ? 1 : 0,
  }));
  mocks.checkoutQuery.mockImplementation(async (sql: string) => {
    if (sql.includes(' AS micros')) return { rows: [{ micros: '0' }], rowCount: 1 };
    if (sql.includes(' AS credits, COALESCE(MAX')) return { rows: [{ credits: '0', committed: '0', halted: false }], rowCount: 1 };
    if (sql.includes(' AS ready')) return { rows: [{ ready: true }], rowCount: 1 };
    if (sql.includes(' AS month')) return { rows: [{ month: '2026-11-01' }], rowCount: 1 };
    if (sql.includes('SELECT committed_micros')) return { rows: [{ committed_micros: '0', halted: false }], rowCount: 1 };
    if (sql.includes(' AS outstanding')) return { rows: [{ outstanding: '0' }], rowCount: 1 };
    return { rows: [], rowCount: /SELECT id FROM|INSERT INTO/.test(sql) ? 1 : 0 };
  });
  external.mockResolvedValue(new Response(JSON.stringify({ data: [{ link: 'https://shared-live.payrexx.com/pay/test' }] })));
});
afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('isolated Payrexx checkout', () => {
  it('restricts checkout to the selected test provider with a server-side price and reference', async () => {
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ url: 'https://shared-live.payrexx.com/pay/test' });
    const [endpoint, options] = external.mock.calls[0];
    expect(endpoint).toBe('https://api.payrexx.com/v1.19/Gateway/?instance=shared-live');
    expect(options.headers['X-API-KEY']).toBe('test-key');
    const body = JSON.parse(options.body);
    expect(body).toMatchObject({ amount: 890, currency: 'CHF', psp: [27] });
    expect(body).not.toHaveProperty('subscriptionState');
    expect(mocks.checkoutQuery.mock.calls.find(([sql]) => sql.includes('INSERT INTO payment_orders'))?.[1])
      .toEqual([body.referenceId, 'verified-test-user', 'weekly', 890, 'CHF', 'sandbox-1', 27]);
  });

  it('keeps unrestricted gateways and production closed', async () => {
    vi.stubEnv('PAYREXX_SANDBOX_PSP_ID', '');
    expect((await POST(request())).status).toBe(503);
    vi.stubEnv('PAYREXX_SANDBOX_PSP_ID', '44,27');
    expect((await POST(request())).status).toBe(503);
    vi.stubEnv('PAYREXX_SANDBOX_PSP_ID', '27');
    vi.stubEnv('VERCEL_ENV', 'production');
    expect((await POST(request())).status).toBe(503);
    expect(external).not.toHaveBeenCalled();
  });

  it('checks the origin, active session, plan, and exact terms version before starting a payment', async () => {
    expect((await POST(request(undefined, 'https://unrelated.example.test'))).status).toBe(403);
    expect((await POST(request({ plan: 'monthly', termsVersion: 'sandbox-1', acceptTerms: true }))).status).toBe(400);
    expect((await POST(request({ plan: 'weekly', termsVersion: 'sandbox-0', acceptTerms: true }))).status).toBe(400);
    mocks.session.mockRejectedValue(new Error('Signed out'));
    expect((await POST(request())).status).toBe(401);
    expect((await GET(new NextRequest(origin + '/api/payrexx/checkout'))).status).toBe(401);
    expect(external).not.toHaveBeenCalled();
  });

  it('only returns account-owned status without exposing gateway URLs or order identifiers', async () => {
    mocks.query.mockResolvedValueOnce({ rows: [{ reference_id: 'private', status: 'paid', gateway_url: 'private' }], rowCount: 1 });
    mocks.query.mockResolvedValueOnce({ rows: [{}], rowCount: 1 });
    expect(await (await GET(new NextRequest(origin + '/api/payrexx/checkout'))).json()).toEqual({ enabled: true, orderStatus: 'paid', active: true, canResume: false, canReconcile: false, termsVersion: 'sandbox-1' });
    expect(mocks.query.mock.calls.every(([, args]) => args[0] === 'verified-test-user')).toBe(true);
  });

  it('resumes only an unexpired checkout for the same account and avoids creating a duplicate', async () => {
    mocks.query.mockResolvedValueOnce({ rows: [{
      reference_id: 'private', status: 'gateway-created', gateway_url: 'https://shared-live.payrexx.com/pay/existing',
      gateway_expires_at: new Date(Date.now() + 60000), sandbox_psp_id: 27,
    }], rowCount: 1 });
    expect(await (await POST(request())).json()).toEqual({ url: 'https://shared-live.payrexx.com/pay/existing' });
    mocks.checkoutQuery.mockResolvedValueOnce({ rowCount: 0 }).mockResolvedValueOnce({ rowCount: 1 })
      .mockResolvedValueOnce({ rowCount: 0 }).mockResolvedValueOnce({ rowCount: 0 });
    expect((await POST(request())).status).toBe(409);
    expect(external).not.toHaveBeenCalled();
  });

  it('rejects a checkout link from a different merchant and leaves ambiguous orders for review', async () => {
    external.mockResolvedValueOnce(new Response(JSON.stringify({ data: [{ link: 'https://other-merchant.payrexx.com/pay/live' }] })));
    expect((await POST(request())).status).toBe(502);
    expect(mocks.query.mock.calls.some(([sql]) => sql.includes('UPDATE payment_orders'))).toBe(false);
  });
});

it('limits protected production checkout to the verified acceptance account and the weekly product', async () => {
  const productionSettings = {
    VERCEL_ENV: 'production', PAYREXX_WEEKLY_LIVE_CHECKOUT: 'true', PAYREXX_WEEKLY_LIVE_PSP_ID: '44',
    PAYREXX_WEEKLY_LIVE_TERMS_VERSION: approvedWeeklyTermsVersion, PAYREXX_WEEKLY_LIVE_ACCEPTANCE_EMAIL: 'tester@example.test',
    NEXT_PUBLIC_SITE_URL: productOrigin, PUBLIC_SITE_LAUNCHED: 'false', PAYREXX_API_KEY: 'production-fixture', PAYREXX_SUBSCRIPTION_MAX_FEE_BPS: '200', PAYREXX_SUBSCRIPTION_MAX_FEE_CENTS: '30',
    PAYREXX_WEBHOOK_SIGNING_KEY: 'production-signing-fixture', EMAIL_TRANSPORT: 'gmail-api', GMAIL_API_CLIENT_ID: 'fixture-id',
    GMAIL_API_CLIENT_SECRET: 'fixture-secret', GMAIL_API_REFRESH_TOKEN: 'fixture-token', MOTIVATIONS_PAID_AI_ENABLED: 'true',
    MOTIVATIONS_AI_PRICE_APPROVED_UNTIL: new Date(Date.now() + 8 * 86400000).toISOString(),
    MOTIVATIONS_PRODUCT_AI_MONTHLY_LIMIT_MICROS: '2000000', OPENAI_API_KEY: 'fixture-only',
  };
  for (const [name, value] of Object.entries(productionSettings)) vi.stubEnv(name, value);
  const liveRequest = (plan = 'weekly', terms = approvedWeeklyTermsVersion) => new NextRequest(productOrigin + '/api/payrexx/checkout', {
    method: 'POST', headers: { origin: productOrigin, host: 'motivationsboost.th-analytica.com', 'content-type': 'application/json' },
    body: JSON.stringify({ plan, termsVersion: terms, acceptTerms: true, locale: 'fr' }),
  });
  mocks.session.mockResolvedValue({ user: { id: 'verified-test-user', email: 'other@example.test', emailVerified: true } });
  expect((await POST(liveRequest())).status).toBe(503);
  mocks.session.mockResolvedValue({ user: { id: 'verified-test-user', email: 'tester@example.test', emailVerified: false } });
  expect((await POST(liveRequest())).status).toBe(503);
  mocks.session.mockResolvedValue({ user: { id: 'verified-test-user', email: 'tester@example.test', emailVerified: true } });
  expect((await POST(liveRequest('monthly'))).status).toBe(400);
  vi.stubEnv('MOTIVATIONS_AI_PRICE_APPROVED_UNTIL', new Date(Date.now() + 3600000).toISOString());
  expect((await POST(liveRequest())).status).toBe(503);
  vi.stubEnv('MOTIVATIONS_AI_PRICE_APPROVED_UNTIL', productionSettings.MOTIVATIONS_AI_PRICE_APPROVED_UNTIL);
  vi.stubEnv('MOTIVATIONS_PRODUCT_AI_MONTHLY_LIMIT_MICROS', '');
  expect((await POST(liveRequest())).status).toBe(503);
  expect(external).not.toHaveBeenCalled();
  vi.stubEnv('MOTIVATIONS_PRODUCT_AI_MONTHLY_LIMIT_MICROS', '2000000');
  mocks.checkoutQuery.mockImplementationOnce(async () => ({ rowCount: 0 }))
    .mockImplementationOnce(async () => ({ rowCount: 1 }))
    .mockImplementationOnce(async () => ({ rowCount: 0 }))
    .mockImplementationOnce(async () => ({ rowCount: 1 }));
  expect((await POST(liveRequest())).status).toBe(409);
  expect(external).not.toHaveBeenCalled();
  external.mockResolvedValueOnce(Response.json({ data: [{ link: 'https://shared-live.payrexx.com/pay/synthetic', id: 123 }] }));
  expect((await POST(liveRequest())).status).toBe(200);
  const details = JSON.parse(external.mock.calls[0][1].body);
  expect(details).toMatchObject({ amount: 890, currency: 'CHF', psp: [44], pm: ['twint'], sku: 'motivationsboost-weekly', preAuthorization: false });
  expect(details).not.toHaveProperty('subscriptionState');
  expect(mocks.checkoutQuery.mock.calls.find(([sql]) => sql.includes('INSERT INTO payment_orders'))?.[1])
    .toEqual([details.referenceId, 'verified-test-user', 'weekly', 890, 'CHF', approvedWeeklyTermsVersion, 44, 'fr']);

  vi.stubEnv('PAYREXX_CREDITS_SMALL_ENABLED', 'true');
  vi.stubEnv('PAYREXX_CREDIT_PACK_TERMS_VERSION', approvedCreditPackTermsVersion);
  expect((await POST(liveRequest('credits_small', approvedCreditPackTermsVersion))).status).toBe(400);

  vi.stubEnv('PUBLIC_SITE_LAUNCHED', 'true');
  vi.stubEnv('PAYREXX_PAYMENTS_ENABLED', 'true');
  vi.stubEnv('PAYREXX_BILLING_VALIDATED', 'true');
  expect((await POST(liveRequest('credits_large', approvedCreditPackTermsVersion))).status).toBe(400);
  expect((await POST(liveRequest('credits_small', approvedWeeklyTermsVersion))).status).toBe(400);
  // Under 80% estimated margin remains eligible if fees and credits are covered.
  vi.stubEnv('PAYREXX_SUBSCRIPTION_MAX_FEE_CENTS', '101');
  external.mockResolvedValueOnce(Response.json({ data: [{ link: 'https://shared-live.payrexx.com/pay/synthetic-pack', id: 125 }] }));
  expect((await POST(liveRequest('credits_small', approvedCreditPackTermsVersion))).status).toBe(200);
  const pack = JSON.parse(external.mock.calls[1][1].body);
  expect(pack).toMatchObject({ amount: 990, currency: 'CHF', psp: [44], sku: 'motivationsboost-credits-small' });
  expect(pack).not.toHaveProperty('subscriptionState');
  vi.stubEnv('PAYREXX_SUBSCRIPTION_MAX_FEE_CENTS', '1000');
  expect((await POST(liveRequest('credits_small', approvedCreditPackTermsVersion))).status).toBe(503);
  expect(external).toHaveBeenCalledTimes(2);
});
