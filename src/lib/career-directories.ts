import type { ProductLocale } from './product-locale';

export const careerDirectories = [
  { title: 'Job-Room · arbeit.swiss', url: 'https://www.job-room.ch/', sector: 'ch' },
  { title: 'EURES · European Employment Services', url: 'https://eures.europa.eu/jobseekers_en', sector: 'international' },
  { title: 'Stellenportal des Bundes', url: 'https://www.stelle.admin.ch/', sector: 'public' },
  { title: 'Stadt Bern', url: 'https://www.bern.ch/jobs', sector: 'public' },
  { title: 'Kanton Bern', url: 'https://www.jobs.sites.be.ch/', sector: 'public' },
  { title: 'SBB', url: 'https://company.sbb.ch/de/jobs-karriere/jobs/offene-stellen.html', sector: 'regional' },
  { title: 'Die Schweizerische Post', url: 'https://career.post.ch/', sector: 'regional' },
  { title: 'Migros-Gruppe', url: 'https://migros-gruppe.jobs/', sector: 'retail' },
  { title: 'Coop', url: 'https://www.coopjobs.ch/', sector: 'retail' },
  { title: 'Insel Gruppe', url: 'https://inselgruppe.ch/de/jobs-und-karriere/offene-stellen', sector: 'health' },
  { title: 'Gastrojobs', url: 'https://www.gastrojobs.ch/', sector: 'hospitality' },
] as const;

export const trainingDirectories = [
  { title: 'swissuniversities', url: 'https://www.swissuniversities.ch/en/higher-education-area/continuing-education', region: 'ch' },
  { title: 'ETH Zürich', url: 'https://sce.ethz.ch/en/programmes-and-courses/search-current-courses.html', region: 'ch' },
  { title: 'Europass', url: 'https://europa.eu/europass/eportfolio/screen/course?lang=en', region: 'international' },
  { title: 'The Open University · OpenLearn', url: 'https://www.open.edu/openlearn/free-courses', region: 'international' },
] as const;

export const directoryCopy = {
  de: { careers: 'Weitere Stellenquellen direkt öffnen', training: 'Schweizer und internationale Kurskataloge',
    public: 'Öffentliche Verwaltung', regional: 'Regionale Arbeitgeber', retail: 'Detailhandel',
    health: 'Gesundheitswesen', hospitality: 'Hotellerie und Tourismus', ch: 'Schweiz', international: 'International',
    note: 'Die Suche auf diesen Seiten findet direkt beim jeweiligen Anbieter statt.' },
  en: { careers: 'Open more vacancy sources', training: 'Swiss and international course catalogues',
    public: 'Public administration', regional: 'Regional employers', retail: 'Retail',
    health: 'Healthcare', hospitality: 'Hospitality and tourism', ch: 'Switzerland', international: 'International',
    note: 'Search directly on each provider’s site.' },
  fr: { careers: 'Ouvrir d’autres sources d’offres', training: 'Catalogues de formation suisses et internationaux',
    public: 'Administration publique', regional: 'Employeurs régionaux', retail: 'Commerce de détail',
    health: 'Santé', hospitality: 'Hôtellerie et tourisme', ch: 'Suisse', international: 'International',
    note: 'La recherche s’effectue directement sur le site de chaque organisme.' },
  it: { careers: 'Apri altre fonti di offerte', training: 'Cataloghi di formazione svizzeri e internazionali',
    public: 'Amministrazione pubblica', regional: 'Datori di lavoro regionali', retail: 'Commercio al dettaglio',
    health: 'Sanità', hospitality: 'Ospitalità e turismo', ch: 'Svizzera', international: 'Internazionale',
    note: 'La ricerca si svolge direttamente sul sito di ogni organizzazione.' },
} satisfies Record<ProductLocale, Record<'careers' | 'training' | 'public' | 'regional' | 'retail' | 'health' | 'hospitality' | 'ch' | 'international' | 'note', string>>;
