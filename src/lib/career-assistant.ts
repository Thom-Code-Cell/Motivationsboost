import type { ProductLocale } from './product-locale';

export const careerActionCredits = { chat: 2, dossier: 6, match: 2 } as const;
export const starterCareerActionCredits = { chat: 1, match: 3 } as const;

export type CareerDossier = Record<'cv' | 'letter' | 'email' | 'review', string>;

const dossierCopy = {
  de: {
    email: 'Betreff: Bewerbung als [Stellenbezeichnung]\n\nGuten Tag [Name]\n\nIm Anhang sende ich Ihnen meine Bewerbung. Für Rückfragen bin ich gerne erreichbar.\n\nFreundliche Grüsse\n[Name]',
    review: '☐ Stellenbezeichnung, Anrede und Kontaktdaten ergänzen\n☐ Angaben im Lebenslauf und im Schreiben mit den eigenen Unterlagen abgleichen\n☐ Konkreten Stellenbezug und eigene Handlung im Beispiel prüfen\n☐ Gewünschte Nachweise auswählen und Dateien vor dem Versand öffnen',
  },
  en: {
    email: 'Subject: Application for [job title]\n\nDear [name],\n\nPlease find my application attached. I am available to answer any questions.\n\nKind regards,\n[Name]',
    review: '☐ Fill in the role, greeting and contact details\n☐ Check the CV and letter against your records\n☐ Check the link to the role and your own action in the example\n☐ Select supporting documents and open each file before sending',
  },
  fr: {
    email: 'Objet : Candidature au poste de [intitulé]\n\nBonjour [nom],\n\nVous trouverez ma candidature en pièce jointe. Je reste à votre disposition pour toute question.\n\nMeilleures salutations,\n[Nom]',
    review: '☐ Compléter le poste, la formule d’appel et les coordonnées\n☐ Vérifier le CV et la lettre à partir de vos documents\n☐ Vérifier le lien avec le poste et votre action dans l’exemple\n☐ Sélectionner et ouvrir les pièces avant l’envoi',
  },
  it: {
    email: 'Oggetto: Candidatura per [ruolo]\n\nBuongiorno [nome],\n\nin allegato invio la mia candidatura. Resto a disposizione per eventuali domande.\n\nCordiali saluti,\n[Nome]',
    review: '☐ Completare il ruolo, il saluto e i recapiti\n☐ Controllare CV e lettera con i propri documenti\n☐ Verificare il legame con il ruolo e la propria azione nell’esempio\n☐ Selezionare e aprire gli allegati prima dell’invio',
  },
} as const;

export function createDossier(cv: string, letter: string, locale: ProductLocale): CareerDossier {
  return { cv, letter, ...dossierCopy[locale] };
}

export type CareerMessage = { role: 'user' | 'assistant'; text: string };
export type CareerJob = { id?: number; board?: string; title: string; location: string; employer: string; url: string; description: string; updatedAt?: string };

const stopWords = new Set('und oder mit der die das des den dem ein eine einer eines fuer fur von auf sowie auch beim nach the and for with from that your this une les des pour avec dans sul dei per con che sono'.split(' '));

function normalized(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replaceAll('ß', 'ss');
}

function terms(text: string) {
  return new Set((normalized(text).match(/[\p{L}\p{N}]+/gu) ?? []).filter(word => word.length >= 3 && !stopWords.has(word)));
}

const regionAliases: string[][] = [
  ['zurich', 'zuerich', 'zrh', 'zurigo'], ['geneve', 'geneva', 'genf', 'ginevra'],
  ['basel', 'basle', 'basilea'], ['bern', 'berne', 'berna'],
  ['schweiz', 'switzerland', 'suisse', 'svizzera', 'ch'], ['remote', 'homeoffice', 'teletravail'],
];

export function rankCareerJobs(jobs: CareerJob[], profile: string, preferences: string, region: string) {
  const desiredRegions = normalized(region).split(/[,;]+/).map(part => part.trim()).filter(Boolean);
  const desiredTerms = terms(preferences);
  const profileTerms = terms(profile);
  const scored = jobs.flatMap(job => {
    const location = normalized(job.location);
    if (desiredRegions.length && !desiredRegions.some(part => {
      const aliases = regionAliases.find(group => group.includes(part)) ?? [part];
      const locationWords: string[] = location.match(/[\p{L}\p{N}]+/gu) ?? [];
      return aliases.some(alias => alias.includes(' ') ? location.includes(alias) : locationWords.includes(alias));
    })) return [];
    const titleWords = terms(job.title);
    const detailWords = terms(job.description);
    const matches = [...new Set([...desiredTerms, ...profileTerms])].filter(word => titleWords.has(word) || detailWords.has(word));
    const score = matches.reduce((sum, word) => sum + (desiredTerms.has(word) ? 3 : 1) * (titleWords.has(word) ? 3 : 1), 0);
    const criteriaCoverage = desiredTerms.size
      ? Math.round(matches.filter(word => desiredTerms.has(word)).length * 100 / desiredTerms.size) : null;
    return score || (!desiredTerms.size && !profileTerms.size && desiredRegions.length)
      ? [{ job, score, criteriaCoverage, matches: matches.slice(0, 7) }] : [];
  }).sort((a, b) => b.score - a.score || a.job.title.localeCompare(b.job.title));
  const seen = new Set<string>();
  return scored.filter(({ job }) => {
    if (seen.has(job.url)) return false;
    seen.add(job.url);
    return true;
  }).slice(0, 12);
}
