import { describe, expect, it, vi } from 'vitest';
import sitemap from '@/app/sitemap';
import { productFacts, productTopicPath, productTopics } from '@/lib/product-facts';
import { productFaq } from '@/lib/product-faq';
import { productLocales } from '@/lib/product-locale';
import { productOrigin, publicProductSchema } from '@/lib/public-product';

describe('public product information', () => {
  it('lists a unique, reciprocal canonical URL for each localized topic', () => {
    vi.stubEnv('PUBLIC_SITE_LAUNCHED', 'true');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', productOrigin);
    vi.stubEnv('VERCEL_ENV', 'production');
    try {
      const entries = sitemap();
      expect(new Set(entries.map(entry => entry.url)).size).toBe(entries.length);
      for (const topic of productTopics) {
        const paths = Object.fromEntries(productLocales.map(locale => [locale, productOrigin + productTopicPath(locale, topic)]));
        for (const url of Object.values(paths)) {
          expect(entries.find(entry => entry.url === url)?.alternates?.languages).toEqual({ ...paths, 'x-default': paths.de });
        }
      }
      vi.stubEnv('VERCEL_ENV', 'preview');
      expect(sitemap()).toEqual([]);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('uses the same questions and answers in the application schema as on the landing page', () => {
    for (const locale of productLocales) {
      const graph = publicProductSchema(locale)['@graph'];
      expect(graph.some(node => Array.isArray(node['@type']) && node['@type'].includes('WebApplication'))).toBe(true);
      const faq = graph.find(node => node['@type'] === 'FAQPage');
      for (const [name, text] of productFaq[locale]) {
        expect(faq?.mainEntity).toContainEqual({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } });
      }
      expect(new Set(productTopics.map(id => productFacts[locale].topics[id].slug)).size).toBe(productTopics.length);
    }
  });
});
