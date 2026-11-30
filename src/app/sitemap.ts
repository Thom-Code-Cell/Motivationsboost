import type { MetadataRoute } from 'next';
import { productAbout, productLanguageAlternates, productLanguagePaths, productOrigin, productReleasedOn, publicProductApproved } from '@/lib/public-product';

export default function sitemap(): MetadataRoute.Sitemap {
  return publicProductApproved() ? [
    ...Object.values(productLanguagePaths).map(path => ({ url: productOrigin + path, lastModified: productReleasedOn, alternates: { languages: productLanguageAlternates } })),
    { url: productAbout, lastModified: productReleasedOn },
  ] : [];
}
