import { productAbout, productLanguageAlternates, productOrigin, productReleasedOn, publicProductApproved } from '@/lib/public-product';

export function GET() {
  if (!publicProductApproved()) return new Response(null, { status: 404 });
  return new Response([
    '# Motivationsboost',
    '',
    '> Kostenloser Bewerbungsarbeitsbereich von TH Analytica für Stellensuchende. Lokale Ablage, Texterkennung für unterstützte Dateien, Prüfung von Textauszügen und Beschäftigungszeiten sowie ein bearbeitbarer Briefentwurf aus eigenen Angaben.',
    '',
    'FREE kostet CHF 0.00. Nach E-Mail-Bestätigung sind einmalig 3 KI-Credits für ausdrücklich gestartete Aktionen vorgesehen. Stand ' + productReleasedOn + '.',
    '',
    `- [Über Motivationsboost](${productAbout})`,
    ...Object.entries(productLanguageAlternates).filter(([language]) => language !== 'x-default').map(([language, url]) => `- [${language.toUpperCase()}](${url})`),
    `- [Datenschutzhinweise](${productOrigin}/datenschutz)`,
    `- [Impressum](${productOrigin}/impressum)`,
    `- [Maschinenlesbare Produktinformationen](${productOrigin}/ai-discovery.json)`,
    `- [Grenzen externer Agenten](${productOrigin}/.well-known/ai-governance.json)`,
    '',
  ].join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
