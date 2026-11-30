import type { ProductLocale } from './product-locale';

export const cvFields = ['name', 'contact', 'profile', 'experience', 'education', 'skills', 'languages'] as const;
export type CvField = typeof cvFields[number];
export type ProfessionalCv = Record<CvField, string>;
export const cvTemplates = ['chronological', 'competencies'] as const;
export type CvTemplate = typeof cvTemplates[number];

const labels = {
  de: ['Name', 'Kontaktdaten', 'Berufsprofil', 'Berufserfahrung', 'Ausbildung', 'Kompetenzen', 'Sprachen'],
  en: ['Name', 'Contact', 'Professional profile', 'Experience', 'Education', 'Skills', 'Languages'],
  fr: ['Nom', 'Coordonnées', 'Profil professionnel', 'Expérience professionnelle', 'Formation', 'Compétences', 'Langues'],
  it: ['Nome', 'Contatti', 'Profilo professionale', 'Esperienza lavorativa', 'Formazione', 'Competenze', 'Lingue'],
} as const;

export function cvLabel(field: CvField, locale: ProductLocale) {
  return labels[locale][cvFields.indexOf(field)];
}

export function readCvSections(text: string): ProfessionalCv {
  const result: ProfessionalCv = { name: '', contact: '', profile: '', experience: '', education: '', skills: '', languages: '' };
  let section: CvField = 'experience';
  for (const line of text.split(/\r?\n/)) {
    const name = line.trim().replace(/:$/, '').toLocaleLowerCase();
    const field = cvFields.find(item => Object.values(labels).some(group =>
      group[cvFields.indexOf(item)].toLocaleLowerCase() === name));
    if (field) section = field;
    else if (line.trim()) result[section] += (result[section] ? '\n' : '') + line.trim();
  }
  return result;
}

export function buildProfessionalCv(cv: ProfessionalCv, template: CvTemplate, locale: ProductLocale) {
  const order: CvField[] = template === 'chronological'
    ? ['profile', 'experience', 'education', 'skills', 'languages']
    : ['profile', 'skills', 'experience', 'education', 'languages'];
  return [cv.name.trim(), cv.contact.trim(), ...order.map(field => {
    const value = cv[field].trim();
    return value ? cvLabel(field, locale) + '\n' + value : '';
  })].filter(Boolean).join('\n\n');
}

const stop = new Set('this that will should with from into have your about their their all such work role offer team candidate can jobs the and for der die das des den eine einer einem einen uns wir wird und bei mit müssen fuer nach team les des une avec dans vous nous pour poste del della della per con una che sono delle'.split(' '));
const words = (text: string) => text.toLocaleLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
  .match(/[\p{L}\p{N}+#]{3,}/gu)?.filter(word => !stop.has(word)) ?? [];

export function analyseCv(cv: ProfessionalCv, vacancy: string) {
  const contents = Object.values(cv).join('\n');
  const termSet = new Set(words(contents));
  const counts = new Map<string, number>();
  for (const word of words(vacancy).slice(0, 2000)) counts.set(word, (counts.get(word) ?? 0) + 1);
  const selected = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([word]) => word);
  const changes = cvFields.flatMap(field => {
    const original = cv[field];
    const corrected = original.replace(/[\t\u00a0]+/g, ' ')
      .replace(/^[ \t]*[•▪◆–][ \t]+/gm, '- ').replace(/ +$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
    return original !== corrected ? [{ field, original, corrected }] : [];
  });
  return {
    matched: selected.filter(term => termSet.has(term)), missing: selected.filter(term => !termSet.has(term)),
    incomplete: (['name', 'contact', 'experience', 'education'] as const).filter(key => !cv[key].trim()),
    long: contents.split('\n').some(line => line.length > 180),
    changes,
  };
}
