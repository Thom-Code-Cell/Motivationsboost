import { afterEach, describe, expect, it, vi } from 'vitest';
import { unstable_getResponseFromNextConfig } from 'next/experimental/testing/server';
import nextConfig from '../../next.config.js';

afterEach(() => vi.unstubAllEnvs());

describe('production canonical redirect', () => {
  it('lets the authenticated radar route run on the Vercel host and keeps other redirects', async () => {
    const origin = 'https://motivationsboost.th-analytica.com';
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('PUBLIC_SITE_LAUNCHED', 'true');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', origin);

    for (const path of ['/', '/fr', '/api/payrexx/subscription/renewal', '/api/ops/job-radar/example']) {
      const response = await unstable_getResponseFromNextConfig({
        url: 'https://motivationsboost-preview.vercel.app' + path,
        headers: { host: 'motivationsboost-preview.vercel.app' },
        nextConfig,
      });
      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toBe(origin + path);
    }

    const radar = await unstable_getResponseFromNextConfig({
      url: 'https://motivationsboost-preview.vercel.app/api/ops/job-radar',
      headers: { host: 'motivationsboost-preview.vercel.app' },
      nextConfig,
    });
    expect(radar.headers.get('location')).toBeNull();
  });
});
