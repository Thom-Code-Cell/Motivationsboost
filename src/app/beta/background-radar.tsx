'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { RadarHit } from '@/lib/background-radar';
import type { ProductLocale } from '@/lib/product-locale';

type Settings = { keywords: string; region: string; frequency: 'daily' | 'weekly'; emailOptIn: boolean; checkedAt?: string; latest: RadarHit[] };
type State = { settings: Settings | null; emailAvailable: boolean };
const copy = {
  de: ['Job-Radar im Hintergrund', 'Der Radar kann auch bei geschlossenem Browser suchen. Nur deine Suchbegriffe, Region und Benachrichtigungseinstellungen werden dafür zum Konto gespeichert.', 'Stichwörter zur Stelle', 'Region', 'Täglich', 'Wöchentlich', 'Per E-Mail über neue Stellen informieren', 'Suchauftrag auf dem Server speichern', 'Radar mit Suchauftrag und Ergebnissen löschen', 'Letzte Suche', 'Neue Stellen', 'Der Radar ist momentan nicht verfügbar.', 'Ich möchte diese Suchkriterien für den Radar speichern.', 'E-Mail-Versand ist derzeit pausiert.', 'Suchauftrag gespeichert.'],
  en: ['Background job radar', 'The radar can search while the browser is closed. Only keywords, region and notification preferences are stored in your account for this purpose.', 'Vacancy keywords', 'Region', 'Daily', 'Weekly', 'Email me when there are new vacancies', 'Save search on the server', 'Delete radar, search criteria and results', 'Last search', 'New vacancies', 'The radar is currently unavailable.', 'I want to store these search terms for the radar.', 'Email delivery is currently paused.', 'Search saved.'],
  fr: ['Radar d’emploi en arrière-plan', 'Le radar peut rechercher même si le navigateur est fermé. Seuls les mots-clés, la région et les réglages de notification sont enregistrés dans le compte.', 'Mots-clés de l’offre', 'Région', 'Chaque jour', 'Chaque semaine', 'Me prévenir par e-mail des nouvelles offres', 'Enregistrer la recherche sur le serveur', 'Supprimer le radar, la recherche et les résultats', 'Dernière recherche', 'Nouvelles offres', 'Le radar est momentanément indisponible.', 'Je souhaite enregistrer ces critères pour le radar.', 'L’envoi par e-mail est suspendu.', 'Recherche enregistrée.'],
  it: ['Radar del lavoro in background', 'Il radar cerca anche quando il browser è chiuso. Nel tuo account vengono salvate solo parole chiave, regione e preferenze di notifica.', 'Parole chiave', 'Regione', 'Ogni giorno', 'Ogni settimana', 'Avvisami per e-mail delle nuove offerte', 'Salva la ricerca sul server', 'Elimina il radar, la ricerca e i risultati', 'Ultima ricerca', 'Nuove offerte', 'Radar temporaneamente non disponibile.', 'Voglio salvare questi criteri per il radar.', 'L’invio e-mail è sospeso.', 'Ricerca salvata.'],
} as const;
const endpoint = '/api/v2/career/radar';

export function BackgroundRadar({ language }: { language: ProductLocale }) {
  const t = copy[language];
  const [state, setState] = useState<State>();
  const [keywords, setKeywords] = useState('');
  const [region, setRegion] = useState('');
  const [frequency, setFrequency] = useState<Settings['frequency']>('daily');
  const [emailOptIn, setEmail] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [opened, setOpened] = useState(false);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState(false);

  useEffect(() => {
    if (!opened) return;
    const controller = new AbortController();
    void fetch(endpoint, { cache: 'no-store', signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error();
      const result = await response.json() as State;
      if (controller.signal.aborted) return;
      setState(result);
      setKeywords(result.settings?.keywords ?? '');
      setRegion(result.settings?.region ?? '');
      setFrequency(result.settings?.frequency ?? 'daily');
      setEmail(result.settings?.emailOptIn ?? false);
    }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [opened]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!consent || busy || !state) return;
    setBusy(true);
    setError(false);
    setNotice(false);
    try {
      const response = await fetch(endpoint, { method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keywords, region, frequency, locale: language, emailOptIn: state.emailAvailable && emailOptIn, consent }) });
      if (!response.ok) throw new Error();
      setState(await response.json() as State);
      setConsent(false);
      setNotice(true);
    } catch { setError(true); }
    finally { setBusy(false); }
  }

  async function remove() {
    if (busy || !state) return;
    setBusy(true);
    setError(false);
    setNotice(false);
    try {
      if (!(await fetch(endpoint, { method: 'DELETE' })).ok) throw new Error();
      setState({ ...state, settings: null });
      setKeywords('');
      setRegion('');
      setEmail(false);
      setConsent(false);
    } catch { setError(true); }
    finally { setBusy(false); }
  }

  return <details className="space-y-3 rounded border p-4" onToggle={event => {
    if (event.currentTarget.open && !opened) setOpened(true);
  }}>
    <summary className="cursor-pointer font-semibold">{t[0]}</summary>
    <p className="text-sm">{t[1]}</p>
    {error && <p role="alert">{t[11]}</p>}
    {notice && <p role="status">{t[14]}</p>}
    {state && <>
      <form className="space-y-3" onSubmit={save}>
        <div className="grid gap-2 sm:grid-cols-2">
          <label>{t[2]}<input className="block w-full rounded border p-2" required minLength={2} maxLength={120} value={keywords}
            onChange={event => { setKeywords(event.target.value); setConsent(false); }} /></label>
          <label>{t[3]}<input className="block w-full rounded border p-2" maxLength={120} value={region}
            onChange={event => { setRegion(event.target.value); setConsent(false); }} /></label>
        </div>
        <select aria-label={t[4] + ' / ' + t[5]} className="rounded border p-2" value={frequency}
          onChange={event => { setFrequency(event.target.value as Settings['frequency']); setConsent(false); }}>
          <option value="daily">{t[4]}</option><option value="weekly">{t[5]}</option>
        </select>
        {state.emailAvailable ? <label className="block">
          <input type="checkbox" checked={emailOptIn} onChange={event => { setEmail(event.target.checked); setConsent(false); }} /> {t[6]}
        </label> : <p className="text-sm">{t[13]}</p>}
        <label className="block"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} /> {t[12]}</label>
        <div className="flex flex-wrap gap-3">
          <button type="submit" className="rounded border px-3 py-1" disabled={busy || !consent || keywords.trim().length < 2}>{t[7]}</button>
          {state.settings && <button type="button" className="underline" disabled={busy} onClick={() => void remove()}>{t[8]}</button>}
        </div>
      </form>
      {state.settings?.checkedAt && <p className="text-sm">{t[9]} · {new Date(state.settings.checkedAt).toLocaleString(language + '-CH')}</p>}
      {!!state.settings?.latest.length && <div className="space-y-2">
        <h3 className="font-semibold">{t[10]}</h3>
        <ul className="space-y-2">{state.settings.latest.map(hit => <li key={hit.url} className="break-words rounded border p-3">
          <a className="underline" href={hit.url} target="_blank" rel="noopener noreferrer">{hit.title}</a>
          <p>{hit.employer} · {hit.location}</p>
        </li>)}</ul>
      </div>}
    </>}
  </details>;
}
