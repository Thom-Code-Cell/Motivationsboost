import type { LocalDocument } from './local-vault';

const headings = {
  experience: /^(?:berufserfahrung|beruflicher werdegang|tätigkeit|experience|employment|expériences?(?: professionnelles?)?|esperienza(?: lavorativa| professionale)?)$/iu,
  education: /^(?:ausbildung|studium|weiterbildung|qualifikationen?|diplom|zertifikate?|education|training|qualifications?|certificates?|diplômes?|formations?|certificats?|formazione|istruzione|certificazioni)$/iu,
  skills: /^(?:fähigkeiten|kenntnisse|kompetenzen|skills|compétences|competenze)$/iu,
  languages: /^(?:sprachen|sprachkenntnisse|languages|langues|lingue)$/iu,
};
type Field = keyof typeof headings;
type Origin = 'statement' | 'document';
export type CareerFact = { id: string; field: Field; origin: Origin; quote: string; source: string; line: number; subject?: string; period?: string };
type CandidateDocument = Pick<LocalDocument, 'id' | 'name' | 'category' | 'extractedText'>;
const date = '(?:0?[1-9]|1[0-2])[./-]';
const periodPattern = new RegExp('(' + date + ')?((?:19|20)\\d{2})\\s*(?:[-–—]|bis|to|à|al)\\s*(?:(' +
  date + ')?((?:19|20)\\d{2})|(heute|aktuell|present|today|actuel|oggi|presente))', 'iu');
const qualification = /\b(?:bachelor|master(?:'s)?|diplom\p{L}*|diplôm\p{L}*|certificat\p{L}*|zertifikat\p{L}*|laurea|attestato|efz|phd|mba)\b/iu;
const employment = /\b(?:beschäftigt|angestellt|tätig|employed|worked|employé\p{L}*|impiegat\p{L}*)\b/iu;
const fieldNames = Object.keys(headings) as Field[];

function canonical(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function analyseCareerDocuments(documents: CandidateDocument[]) {
  const facts: CareerFact[] = [];
  for (const document of documents) {
    if (!['Lebenslauf', 'Arbeitszeugnis', 'Diplom oder Zertifikat'].includes(document.category)) continue;
    const origin = document.category === 'Arbeitszeugnis' || document.category === 'Diplom oder Zertifikat' ? 'document' : 'statement';
    let section: Field | undefined;
    let count = 0;
    for (const [index, line] of (document.extractedText ?? '').split('\n').entries()) {
      if (count >= 20) break;
      const quote = line.trim();
      if (!quote) continue;
      const divider = quote.indexOf(':');
      const heading = divider < 0 ? quote : quote.slice(0, divider);
      const field = fieldNames.find(name => headings[name].test(heading.trim()));
      if (field) section = field;
      if (field && divider < 0) continue;
      const dates = periodPattern.exec(quote);
      const kind = field ?? (dates && document.category === 'Arbeitszeugnis' || employment.test(quote) ? 'experience' :
        qualification.test(quote) ? 'education' : section);
      if (!kind || quote.length < 8 || quote.length > 500) continue;
      const sub = dates && canonical(quote.replace(dates[0], '').replace(/^.*?:\s*/, ''));
      const period = dates && [dates[2], dates[1]?.slice(0, -1).padStart(2, '0') ?? '', dates[4] ?? 'open',
        dates[3]?.slice(0, -1).padStart(2, '0') ?? ''].join('/');
      facts.push({ id: document.id + ':' + index, field: kind, origin, quote, source: document.name, line: index + 1,
        ...(sub && sub.length >= 5 && { subject: sub, period: period! }) });
      count++;
    }
  }
  const bySubject = new Map<string, CareerFact[]>();
  for (const fact of facts) {
    if (!fact.subject || fact.field !== 'experience') continue;
    bySubject.set(fact.subject, [...(bySubject.get(fact.subject) ?? []), fact]);
  }
  const conflicts = [...bySubject.values()].filter(group => {
    const normalizePrecision = (period?: string) => period?.split('/').filter((_, index) => index % 2 === 0).join('/');
    const samePrecisionDiffers = group.some((first, i) => group.slice(i + 1).some(second => {
      const a = first.period!.split('/');
      const b = second.period!.split('/');
      return normalizePrecision(first.period) !== normalizePrecision(second.period) ||
        Boolean(a[1] && b[1] && a[1] !== b[1] || a[3] && b[3] && a[3] !== b[3]);
    }));
    return new Set(group.map(fact => fact.id.split(':')[0])).size > 1 && samePrecisionDiffers;
  });
  return { facts, conflicts, missing: fieldNames.filter(field => !facts.some(fact => fact.field === field)) };
}
