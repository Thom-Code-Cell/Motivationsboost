import { productTopicPath, productTopics } from '@/lib/product-facts';
import { guideAlternates, guideIds, guidePath } from '@/lib/career-guides';
import { productLocales } from '@/lib/product-locale';
import type { MetadataRoute } from 'next';
import { productAbout, productLanguageAlternates, productLanguagePaths, productOrigin, productReleasedOn, productTopicAlternates, publicProductApproved } from '@/lib/public-product';

export default function sitemap(): MetadataRoute.Sitemap {
  return publicProductApproved() ? [
    ...Object.values(productLanguagePaths).map(path => ({ url: productOrigin + path, lastModified: productReleasedOn, alternates: { languages: productLanguageAlternates } })),
    ...productLocales.flatMap(locale => guideIds.map(id => ({ url: productOrigin + guidePath(locale,id), alternates: { languages: guideAlternates(id) } }))),
    ...productLocales.flatMap(locale => productTopics.map(id => ({ url: productOrigin + productTopicPath(locale, id), lastModified: productReleasedOn, alternates: { languages: productTopicAlternates(id) } }))),
    { url: productAbout, lastModified: productReleasedOn },
  ] : [];
}
