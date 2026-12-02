import { careerLandingCopy } from './career-landing-copy';
import { careerShowcaseCopy } from './career-showcase-copy';
import { applicationReviewCopy } from './application-review-copy';
import { freeStartCopy } from './free-start-copy';
import { productFaq } from './product-faq';
import { productTopicPath, type ProductTopic } from './product-facts';
import { productLocales } from './product-locale';
import { isCareerEconomicsApproved } from './career-economics';

export const productOrigin = 'https://motivationsboost.th-analytica.com';
export const productSupportEmail = 'motivationsboost@th-analytica.com';
export const productAbout = productOrigin + '/about';
export const productSummary = 'Motivationsboost von TH Analytica hilft dir beim Organisieren deiner Bewerbungen, beim lokalen Prüfen von Unterlagen und beim Entwerfen eines Motivationsschreibens.';
export const productLanguagePaths = { de: '/', en: '/en', fr: '/fr', it: '/it' } as const;
export const productLanguageAlternates = { ...Object.fromEntries(Object.entries(productLanguagePaths).map(([language, path]) => [language, productOrigin + path])), 'x-default': productOrigin + '/' };
export const productReleasedOn = '2026-12-02';

export function productTopicAlternates(id: ProductTopic) {
  return { ...Object.fromEntries(productLocales.map(locale => [locale, productOrigin + productTopicPath(locale, id)])),
    'x-default': productOrigin + productTopicPath('de', id) };
}

const productSearchCopy = {
  de: ['Motivationsboost | Bewerbungen organisieren und Motivationsschreiben erstellen', 'Organisiere Bewerbungen, prüfe Unterlagen und abweichende Zeitangaben lokal und erstelle einen bearbeitbaren Briefentwurf. Kostenlos mit Motivationsboost von TH Analytica.'],
  en: ['Motivationsboost | Track job applications and draft cover letters', 'Track applications, review documents and conflicting dates on your device, and draft an editable cover letter with Motivationsboost FREE.'],
  fr: ['Motivationsboost | Suivi des candidatures et lettre de motivation', 'Suivez vos candidatures, vérifiez vos documents et leurs dates sur votre appareil et créez un brouillon de lettre avec Motivationsboost FREE.'],
  it: ['Motivationsboost | Gestione candidature e lettera di motivazione', 'Organizza le candidature, verifica documenti e date sul dispositivo e crea una bozza modificabile con Motivationsboost FREE.'],
} as const;

export function publicProductMetadata(locale: ProductLocale): Metadata {
  const [title, description] = publicSearchCopy(locale);
  const approved = publicProductApproved();
  return {
    title,
    description,
    robots: { index: approved, follow: approved },
    ...(approved ? { openGraph: { title, description, url: productOrigin + productLanguagePaths[locale], siteName: 'Motivationsboost', type: 'website' } } : {}),
    alternates: approved ? { canonical: productOrigin + productLanguagePaths[locale], languages: productLanguageAlternates } : undefined,
    verification: approved && locale === 'de' ? { other: { 'msvalidate.01': 'C27A8B0AA4EE472D0D65799D568FBEDF' } } : undefined,
  };
}

export function publicProductSchema(locale: ProductLocale) {
  const home = productOrigin + '/';
  const localized = productOrigin + productLanguagePaths[locale];
  const career = careerLandingApproved() ? careerShowcaseCopy[locale] : undefined;
  const [, description] = publicSearchCopy(locale);
  const faq = [
    [applicationReviewCopy[locale].question, applicationReviewCopy[locale].answer],
    [freeStartCopy[locale].question, career ? freeStartCopy[locale].flexibleAnswer : freeStartCopy[locale].answer],
    ...productFaq[locale],
    ...(career?.faq ?? []),
  ];
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': 'https://th-analytica.com/#organization', name: 'TH Analytica', url: 'https://th-analytica.com/' },
      { '@type': 'WebSite', '@id': home + '#website', name: 'Motivationsboost', url: home, publisher: { '@id': 'https://th-analytica.com/#organization' }, inLanguage: Object.keys(productLanguagePaths) },
      { '@type': ['SoftwareApplication', 'WebApplication'], '@id': home + '#app', name: 'Motivationsboost', url: home, description, applicationCategory: 'BusinessApplication', operatingSystem: 'Any', browserRequirements: 'Requires a modern web browser', inLanguage: Object.keys(productLanguagePaths), publisher: { '@id': 'https://th-analytica.com/#organization' },
        ...(career ? { featureList: [...career.screenNames, ...career.modules.map(([, name]) => name), applicationReviewCopy[locale].feature] } : {}),
        offers: { '@type': 'Offer', price: 0, priceCurrency: 'CHF', url: home } },
      { '@type': 'WebPage', '@id': localized + '#webpage', url: localized, inLanguage: locale, isPartOf: { '@id': home + '#website' }, mainEntity: { '@id': home + '#app' } },
      { '@type': 'FAQPage', '@id': localized + '#application-review-faq', inLanguage: locale,
        mainEntity: faq.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })) },
    ],
  };
}

function publicSearchCopy(locale: ProductLocale) {
  if (!careerLandingApproved()) return productSearchCopy[locale];
  return [productSearchCopy[locale][0], careerLandingCopy[locale].lead] as const;
}

export function careerLandingApproved() {
  return publicProductApproved() && process.env.MOTIVATIONS_CAREER_LANDING_PUBLIC === 'true' &&
    process.env.MOTIVATIONS_PAID_AI_ENABLED === 'true' &&
    isCareerEconomicsApproved(process.env.MOTIVATIONS_CAREER_ECONOMICS_APPROVAL);
}

export function isCanonicalProductOrigin(value: string | undefined) {
  return value === productOrigin || value === productOrigin + '/';
}

export function publicProductApproved() {
  return process.env.PUBLIC_SITE_LAUNCHED === 'true' &&
    process.env.NEXT_PUBLIC_SITE_URL === productOrigin &&
    process.env.VERCEL_ENV !== 'preview';
}
import type { Metadata } from 'next';
import type { ProductLocale } from './product-locale';
