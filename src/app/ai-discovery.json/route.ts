import { productTopicPath, productTopics } from '@/lib/product-facts';
import { productLocales } from '@/lib/product-locale';
import { careerLandingApproved, productAbout, productLanguageAlternates, productOrigin, productReleasedOn, productSupportEmail, publicProductApproved } from '@/lib/public-product';
import { freeStartCredits } from '@/lib/plans';
import { publicPayrexxPlans } from '@/lib/server/public-payrexx-plans';

export function GET() {
  if (!publicProductApproved()) return new Response(null, { status: 404 });
  return Response.json({
    version: '1.0',
    updated: productReleasedOn,
    product: 'Motivationsboost',
    operator: 'TH Analytica',
    canonical: productOrigin + '/',
    sources: { productFacts: productAbout, freePlan: productOrigin + productTopicPath('de', 'free'),
      privacyTechnology: productOrigin + productTopicPath('de', 'privacy'), privacy: productOrigin + '/datenschutz', terms: productOrigin + '/agb', reference: 'https://th-analytica.com/referenzen#motivationsboost' },
    landingPages: productLanguageAlternates,
    informationPages: Object.fromEntries(productLocales.map(locale => [locale,
      Object.fromEntries(productTopics.map(topic => [topic, productOrigin + productTopicPath(locale, topic)])),
    ])),
    access: {
      entry: productOrigin + '/app?start=signup', accountRequiredForWorkspace: true,
      guidedDraftUsesExternalAI: false, paymentDetailsRequiredForFree: false,
      publicReadOnly: ['/', '/sitemap.xml', '/robots.txt', '/llms.txt', '/ai.txt', '/ai-discovery.json', '/.well-known/ai-governance.json'],
      publicActionApi: false,
    },
    offer: { name: 'FREE', price: 0, currency: 'CHF', aiCredits: freeStartCredits, aiCreditsRenew: false,
      verifiedEmailRequired: true, externalAI: true, externalAIRequiresConsent: true, paidCheckoutAvailable: publicPayrexxPlans().length > 0 },
    freeWorkflows: {
      onDevice: { externalAI: false, features: ['Application and document storage', 'OCR for supported files', 'Guided cover letter drafting'] },
      optionalExternalAI: { provider: 'OpenAI', oneTimeStarterCredits: freeStartCredits, emailVerificationRequired: true, userActionRequired: true },
    },
    features: ['Local application tracking and document storage', 'On-device OCR for supported photos and PDFs', 'Local document evidence review with detection of some conflicting employment dates',
      'CV templates with PDF and Word export',
      ...(careerLandingApproved() ? [
        'Career chat with opt-in local conversation context',
        'Evidence-based job analysis',
        'Local LinkedIn export review, interview practice and career planning',
        'Open training catalogue and links to education providers',
        'Starter credits can fund career chat, one cover letter or one job analysis',
      ] : []),
      'Optional import of publicly accessible HTTPS job listings', 'Editable guided cover-letter draft and export',
      'Optional visible request for human review in cover letters, CVs and application emails', 'Local backup and restore'],
    support: productSupportEmail,
    governance: productOrigin + '/.well-known/ai-governance.json',
  });
}
