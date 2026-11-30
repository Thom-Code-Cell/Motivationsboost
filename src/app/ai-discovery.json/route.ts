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
    sources: { productFacts: productAbout, privacy: productOrigin + '/datenschutz', terms: productOrigin + '/agb', reference: 'https://th-analytica.com/referenzen#motivationsboost' },
    landingPages: productLanguageAlternates,
    offer: { name: 'FREE', price: 0, currency: 'CHF', aiCredits: freeStartCredits, aiCreditsRenew: false,
      verifiedEmailRequired: true, externalAI: true, externalAIRequiresConsent: true, paidCheckoutAvailable: publicPayrexxPlans().length > 0 },
    features: ['Local application tracking and document storage', 'On-device OCR for supported photos and PDFs', 'Local document evidence review with detection of some conflicting employment dates',
      'Employer feeds and original vacancy links', 'CV templates with PDF and Word export',
      ...(careerLandingApproved() ? ['Opt-in local conversation context for extended career guidance'] : []),
      'Optional import of publicly accessible HTTPS job listings', 'Editable guided cover-letter draft and export',
      'Optional visible request for human review in cover letters, CVs and application emails', 'Local backup and restore'],
    support: productSupportEmail,
    governance: productOrigin + '/.well-known/ai-governance.json',
  });
}
