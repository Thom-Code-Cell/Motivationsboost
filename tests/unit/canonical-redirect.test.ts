import { afterEach, describe, expect, it, vi } from 'vitest';
import { unstable_getResponseFromNextConfig } from 'next/experimental/testing/server';
import nextConfig from '../../next.config.js';

afterEach(() => vi.unstubAllEnvs());

describe('production canonical redirect', () => {
  it('preserves public redirects while letting exact cron endpoints reach their handlers', async () => {
    const origin = 'https://motivationsboost.th-analytica.com';
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('PUBLIC_SITE_LAUNCHED', 'true');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', origin);

    for (const path of ['/', '/fr', '/api/payrexx/subscription', '/api/payrexx/webhook',
      '/api/payrexx/subscription/renewal/example', '/api/ops/job-radar/example']) {
      const response = await unstable_getResponseFromNextConfig({
        url: 'https://motivationsboost-preview.vercel.app' + path,
        headers: { host: 'motivationsboost-preview.vercel.app' },
        nextConfig,
      });
      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toBe(origin + path);
    }

    for (const path of ['/api/ops/job-radar', '/api/payrexx/subscription/renewal']) {
      const cron = await unstable_getResponseFromNextConfig({
        url: 'https://motivationsboost-preview.vercel.app' + path,
        headers: { host: 'motivationsboost-preview.vercel.app' },
        nextConfig,
      });
      expect(cron.headers.get('location')).toBeNull();
    }
  });
});
