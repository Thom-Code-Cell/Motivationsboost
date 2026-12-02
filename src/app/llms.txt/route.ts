import { productFacts, productTopicPath, productTopics } from '@/lib/product-facts';
import { careerLandingApproved, productAbout, productLanguageAlternates, productOrigin, productReleasedOn, publicProductApproved } from '@/lib/public-product';

export function GET() {
  if (!publicProductApproved()) return new Response(null, { status: 404 });
  const career = careerLandingApproved();
  return new Response([
    '# Motivationsboost',
    '',
    career
      ? '> Persönlicher KI-Karriereassistent von TH Analytica. Karrierechat mit freiwillig geteiltem lokalem Kontext, Stellenanalyse, Lebenslauf, LinkedIn-Profil, Interviewtraining und Bewerbungsverwaltung.'
      : '> Kostenloser Bewerbungsarbeitsbereich von TH Analytica für Stellensuchende. Lokale Ablage, Texterkennung für unterstützte Dateien, Prüfung von Textauszügen und Beschäftigungszeiten sowie ein bearbeitbarer Briefentwurf aus eigenen Angaben.',
    '',
    'FREE kostet CHF 0.00. Nach E-Mail-Bestätigung sind einmalig 3 KI-Credits für ausdrücklich gestartete Aktionen vorgesehen. Stand ' + productReleasedOn + '.',
    ...(career ? ['Eine Karrierechat-Nachricht kostet 1 Credit. Ein Motivationsschreiben oder eine Stellenanalyse kostet 3 Credits. Entwürfe mit der geführten Vorlage benötigen keine externe KI.'] : []),
    '',
    `- [Über Motivationsboost](${productAbout})`,
    ...Object.entries(productLanguageAlternates).filter(([language]) => language !== 'x-default').map(([language, url]) => `- [${language.toUpperCase()}](${url})`),
    ...productTopics.map(topic => `- [${productFacts.de.topics[topic].title}](${productOrigin + productTopicPath('de', topic)})`),
    `- [Datenschutzhinweise](${productOrigin}/datenschutz)`,
    `- [Impressum](${productOrigin}/impressum)`,
    `- [Maschinenlesbare Produktinformationen](${productOrigin}/ai-discovery.json)`,
    `- [Grenzen externer Agenten](${productOrigin}/.well-known/ai-governance.json)`,
    '',
  ].join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
