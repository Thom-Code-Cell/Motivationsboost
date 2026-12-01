'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { ProductLocale } from '@/lib/product-locale';
import { webJobSearchCountries, webJobSearchCredits, type WebJobResult } from '@/lib/web-job-search';

const copy = {
  de: { heading: 'Stellensuche im Web · Pilot', role: 'Beruf oder Funktion', place: 'Ort oder Region (optional)', country: 'Suchgebiet',
    worldwide: 'Weltweit', consent: 'Nur Beruf und Ort an Brave senden. Bitte keine Kontakt- oder Bewerbungsdaten eingeben.',
    search: 'Im Web suchen', empty: 'Keine passenden Originalinserate gefunden.', unavailable: 'Websuche gerade nicht möglich. Prüfe Guthaben und Pilotlinimit.',
    current: 'Prüfe beim Arbeitgeber, ob das Inserat noch offen ist.' },
  en: { heading: 'Web job search · Pilot', role: 'Job title or role', place: 'City or region (optional)', country: 'Search area',
    worldwide: 'Worldwide', consent: 'Send only a job title and location to Brave. Leave out contact and application details.',
    search: 'Search the web', empty: 'No matching original job postings found.', unavailable: 'Web search is unavailable. Check your balance and the pilot limit.',
    current: 'Check with the employer whether the posting is still open.' },
  fr: { heading: 'Recherche d’emploi sur le web · Pilote', role: 'Métier ou fonction', place: 'Ville ou région (facultatif)', country: 'Zone de recherche',
    worldwide: 'Monde entier', consent: 'Envoyer uniquement le métier et le lieu à Brave. Excluez les coordonnées et les données de candidature.',
    search: 'Rechercher sur le web', empty: 'Aucune annonce originale correspondante.', unavailable: 'Recherche indisponible. Vérifiez le solde et la limite du pilote.',
    current: 'Vérifiez auprès de l’employeur si le poste est toujours ouvert.' },
  it: { heading: 'Ricerca di lavoro sul web · Pilota', role: 'Professione o ruolo', place: 'Città o regione (facoltativo)', country: 'Area di ricerca',
    worldwide: 'Tutto il mondo', consent: 'Invia a Brave solo il ruolo e il luogo. Ometti recapiti e dati della candidatura.',
    search: 'Cerca sul web', empty: 'Nessun annuncio originale corrispondente.', unavailable: 'Ricerca non disponibile. Controlla il saldo e il limite del progetto pilota.',
    current: 'Verifica presso il datore di lavoro se l’annuncio è ancora aperto.' },
} as const;

const endpoint = '/api/v2/career/jobs/web';
const inputClass = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2';

export function WebJobSearch({ language, balance, onSpend }: { language: ProductLocale; balance: number; onSpend: () => void }) {
  const t = copy[language];
  const [creditCost, setCreditCost] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<WebJobResult[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(endpoint, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (!response.ok) return;
        const config = await response.json();
        if (config.enabled === true && (config.creditCost === 0 || config.creditCost === webJobSearchCredits)) {
          setCreditCost(config.creditCost);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  if (creditCost === null) return null;
  const names = new Intl.DisplayNames([language], { type: 'region' });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creditCost === null || busy || balance < creditCost) return;
    const fields = new FormData(event.currentTarget);
    if (!fields.has('consent')) return;
    setBusy(true);
    setError(false);
    setResults(null);
    try {
      const response = await fetch(endpoint, { method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ role: fields.get('role'), place: (fields.get('place') as string).trim(), country: fields.get('country'),
          language, creditCost, consent: true }),
      });
      if (!response.ok) throw new Error('Search unavailable');
      setResults((await response.json()).results);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
      onSpend();
    }
  }

  return <details className="space-y-3 rounded-lg border p-4">
    <summary className="cursor-pointer font-semibold">{t.heading}</summary>
    <form className="space-y-3" onSubmit={submit} aria-busy={busy}>
      <div className="grid gap-2 sm:grid-cols-3">
        <label>{t.role}<input name="role" className={inputClass} minLength={2} maxLength={85} required /></label>
        <label>{t.place}<input name="place" className={inputClass} maxLength={85} /></label>
        <label>{t.country}<select name="country" className={inputClass} defaultValue="CH">
          {webJobSearchCountries.map(country => <option key={country} value={country}>
            {country === 'ALL' ? t.worldwide : names.of(country)}
          </option>)}
        </select></label>
      </div>
      <label className="flex items-start gap-2 text-sm"><input name="consent" type="checkbox" required />{t.consent}</label>
      <button type="submit" disabled={busy || balance < creditCost} className="rounded-lg border border-slate-800 px-3 py-2 disabled:opacity-50">
        {t.search} · {creditCost} {creditCost === 1 ? 'Credit' : 'Credits'}
      </button>
    </form>
    {error && <p role="alert">{t.unavailable}</p>}
    {results && (results.length ? <>
      <p className="text-sm">{t.current}</p>
      <ul className="space-y-2">{results.map(job => <li key={job.url}>
        <a href={job.url} target="_blank" rel="noopener noreferrer" className="underline">{job.title}</a>
        <span className="ml-2 text-sm">{job.source}</span>
      </li>)}</ul>
    </> : <p role="status">{t.empty}</p>)}
  </details>;
}
