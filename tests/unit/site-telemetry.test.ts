import { beforeEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { sanitizeWebsiteTelemetry } from '@/lib/site-telemetry';

const mocks = vi.hoisted(() => ({ session: vi.fn(), record: vi.fn(), config: vi.fn() }));
vi.mock('@/lib/server/app-session', () => ({ requireAppSession: mocks.session }));
vi.mock('@/lib/server/product-telemetry', () => ({ internalTelemetryEnabled: mocks.config, recordAuthenticatedTelemetry: mocks.record }));
import { POST } from '@/app/api/telemetry/route';
import { metricsAdminAllowed } from '@/lib/server/admin-telemetry';

const origin = 'https://example.test';
beforeEach(() => {
  vi.resetAllMocks();
  mocks.config.mockReturnValue(true);
  mocks.session.mockResolvedValue({ user: { id: 'synthetic-user', emailVerified: true } });
});

it('normalizes public URLs and rejects private or potentially sensitive referrals', () => {
  const metric = { type: 'pageview', url: origin + '/en?secret=synthetic#cv' };
  expect(sanitizeWebsiteTelemetry(metric, origin, 'https://search.example/')).toEqual({ type: 'pageview', url: origin + '/en' });
  expect(sanitizeWebsiteTelemetry({ ...metric, url: origin + '/app' }, origin, '')).toBeNull();
  expect(sanitizeWebsiteTelemetry(metric, origin, origin + '/reset-password?token=synthetic')).toBeNull();
  expect(sanitizeWebsiteTelemetry(metric, origin, 'https://external.example/private')).toBeNull();
  expect(sanitizeWebsiteTelemetry(metric, origin, 'https://external.example/?email=synthetic')).toBeNull();
});

it('admits only first-party fixed events from verified accounts', async () => {
  const request = (value: object, requestOrigin = origin) => new NextRequest(origin + '/api/telemetry', {
    method: 'POST', headers: { origin: requestOrigin, host: 'example.test' }, body: JSON.stringify(value),
  });
  expect((await POST(request({ event: 'ocr' }, 'https://foreign.example'))).status).toBe(403);
  expect((await POST(request({ event: 'ocr', document: 'synthetic private text' }))).status).toBe(400);
  expect((await POST(request({ event: 'ai_error' }))).status).toBe(400);
  mocks.session.mockResolvedValueOnce({ user: { id: 'synthetic-user', emailVerified: false } });
  expect((await POST(request({ event: 'ocr' }))).status).toBe(401);
  expect((await POST(request({ event: 'ocr' }))).status).toBe(204);
  expect(mocks.record).toHaveBeenCalledExactlyOnceWith('ocr', 'synthetic-user');
});

it('denies visitors and verified non-admin users and admits only verified allowlisted IDs', async () => {
  vi.stubEnv('MOTIVATIONS_METRICS_ADMIN_UIDS', 'synthetic-admin');
  try {
    expect(await metricsAdminAllowed()).toBe(false);
    mocks.session.mockResolvedValueOnce({ user: { id: 'synthetic-admin', emailVerified: false } });
    expect(await metricsAdminAllowed()).toBe(false);
    mocks.session.mockResolvedValueOnce({ user: { id: 'synthetic-admin', emailVerified: true } });
    expect(await metricsAdminAllowed()).toBe(true);
  } finally {
    vi.unstubAllEnvs();
  }
});
