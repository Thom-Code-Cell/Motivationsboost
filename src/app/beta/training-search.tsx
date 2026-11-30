'use client';

import { CareerDirectoryLinks } from './career-directory-links';
import { useState, type FormEvent } from 'react';
import type { ProductLocale } from '@/lib/product-locale';

const copy = {
  de: ['Aktuelle Weiterbildungen recherchieren', 'Die Suche fragt den offenen französischen Weiterbildungskatalog ab. Gib nur Fachbegriffe ein. Schweizer Angebote sind in dieser Quelle nicht enthalten.', 'Thema', 'Nur Angebote mit Fernunterricht', 'Katalog durchsuchen', 'Katalog vorübergehend nicht verfügbar oder Suchbegriff ungültig.', 'Keine passenden Angebote im Katalog gefunden.', 'Fernunterricht verfügbar', 'Katalogstand', 'Stunden', 'Datenquelle Caisse des Dépôts, Licence Ouverte 2.0. Preise und Teilnahmevoraussetzungen beim Anbieter prüfen.'],
  en: ['Find current training', 'This searches France’s open training catalogue. Enter topic keywords only. This source does not cover Swiss courses.', 'Topic', 'Courses with distance learning only', 'Search catalogue', 'The catalogue is unavailable or the search term is invalid.', 'No matching catalogue entries.', 'Distance learning available', 'Catalogue date', 'hours', 'Source Caisse des Dépôts, Open Licence 2.0. Check prices and eligibility with the provider.'],
  fr: ['Rechercher des formations actuelles', 'La recherche interroge le catalogue ouvert français. Saisissez uniquement les mots-clés du domaine. Cette source ne couvre pas les formations suisses.', 'Domaine', 'Formations à distance uniquement', 'Rechercher dans le catalogue', 'Le catalogue est indisponible ou le mot-clé est invalide.', 'Aucune formation correspondante.', 'Formation à distance disponible', 'Date du catalogue', 'heures', 'Source Caisse des Dépôts, Licence Ouverte 2.0. Vérifiez les prix et les conditions auprès de l’organisme.'],
  it: ['Cerca corsi di formazione attuali', 'La ricerca usa il catalogo aperto francese. Inserisci solo parole chiave disciplinari. La fonte non copre i corsi svizzeri.', 'Argomento', 'Solo corsi con formazione a distanza', 'Cerca nel catalogo', 'Catalogo indisponibile o termine non valido.', 'Nessun corso corrispondente.', 'Formazione a distanza disponibile', 'Data del catalogo', 'ore', 'Fonte Caisse des Dépôts, Licenza aperta 2.0. Verifica prezzi e requisiti con l’organizzatore.'],
} as const;
type Course = { title: string; provider: string; region?: string; date: string; remote: boolean; url: string;
  min?: number; max?: number; minHours?: number; maxHours?: number };

export function TrainingSearch({ language }: { language: ProductLocale }) {
  const t = copy[language];
  const [query, setQuery] = useState('');
  const [remote, setRemote] = useState(true);
  const [results, setResults] = useState<Course[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const euros = new Intl.NumberFormat(language + '-CH', { currency: 'EUR', style: 'currency' });

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(false);
    setResults(undefined);
    try {
      const response = await fetch('/api/v2/career/training', { method: 'POST',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, remote }) });
      if (!response.ok) throw new Error();
      const { courses } = await response.json() as { courses: Course[] };
      setResults(courses);
    } catch { setError(true); }
    finally { setBusy(false); }
  }

  return <><details className="space-y-3 rounded border p-4">
    <summary className="cursor-pointer font-semibold">{t[0]}</summary>
    <p className="text-sm">{t[1]}</p>
    <form className="space-y-2" onSubmit={search}>
      <label className="block">{t[2]}<input className="block w-full rounded border p-2" required minLength={2} maxLength={64}
        value={query} onChange={event => setQuery(event.target.value)} /></label>
      <label className="block"><input type="checkbox" checked={remote} onChange={event => setRemote(event.target.checked)} /> {t[3]}</label>
      <button type="submit" disabled={busy || query.trim().length < 2} className="rounded border px-3 py-1">{t[4]}</button>
    </form>
    {error && <p role="alert">{t[5]}</p>}
    {results?.length === 0 && <p role="status">{t[6]}</p>}
    {!!results?.length && <ul className="space-y-2">
      {results.map((course, index) => <li className="rounded border p-3 break-words" key={index}>
        <a className="font-medium underline" href={course.url} target="_blank" rel="noopener noreferrer">{course.title}</a>
        <p>{[course.provider, course.region, course.remote ? t[7] : null].filter(Boolean).join(' · ')}</p>
        <p className="text-sm">{t[8]} · {course.date}
          {course.min != null && <> · {euros.format(course.min)}{course.max != null && course.max > course.min && ' – ' + euros.format(course.max)}</>}
          {course.minHours ? <> · {course.minHours}{course.maxHours != null && course.maxHours > course.minHours && '–' + course.maxHours} {t[9]}</> : null}
        </p>
      </li>)}
    </ul>}
    <p className="text-sm">{t[10]}</p>
  </details><CareerDirectoryLinks language={language} mode="training" /></>;
}
