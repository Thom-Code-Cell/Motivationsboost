'use client';

import { useState } from 'react';
import { careerActionCredits, starterCareerActionCredits } from '@/lib/career-assistant';
import { careerMatchInput, matchEvidenceLevels, matchPriorities, type CareerMatch } from '@/lib/career-match';
import type { ProductLocale } from '@/lib/product-locale';

const labels = {
  de: ['Stellenanalyse mit Belegen', 'Ausschnitt aus dem Stelleninserat', 'Nachweise und Erfahrungen', 'Inserat aus dem Arbeitsbereich übernehmen', 'OpenAI darf die angezeigten Ausschnitte für die Analyse verarbeiten.', 'Analysieren', 'Die Analyse war gerade nicht möglich.', 'Belegabdeckung', 'Muss · 3 Punkte. Weitere Kriterien · 1 Punkt. Teilbelege zählen zur Hälfte.', 'Keine belegbaren Anforderungen gefunden.', ['Muss', 'Wunsch', 'Nicht bezeichnet'], ['Belegt', 'Teilweise belegt', 'Kein Beleg im Ausschnitt']],
  en: ['Evidence-based job analysis', 'Vacancy excerpt', 'Evidence and experience', 'Use the vacancy from your workspace', 'OpenAI may process these excerpts for the analysis.', 'Analyse', 'The analysis is temporarily unavailable.', 'Evidence coverage', 'Required criteria carry 3 points. Other criteria carry 1 point. Partial evidence counts for half.', 'No verifiable requirements found.', ['Required', 'Preferred', 'Unspecified'], ['Supported', 'Partly supported', 'No evidence in the excerpt']],
  fr: ['Analyse de l’offre avec justificatifs', 'Extrait de l’offre', 'Expériences et justificatifs', 'Utiliser l’offre de votre espace de travail', 'OpenAI peut traiter ces extraits pour l’analyse.', 'Analyser', 'L’analyse est momentanément indisponible.', 'Couverture des justificatifs', 'Critère obligatoire · 3 points. Autres critères · 1 point. Un justificatif partiel compte pour moitié.', 'Aucune exigence vérifiable trouvée.', ['Obligatoire', 'Souhaité', 'Non précisé'], ['Justifié', 'Partiellement justifié', 'Aucun justificatif dans l’extrait']],
  it: ['Analisi dell’offerta con riscontri', 'Estratto dell’annuncio', 'Esperienze e riscontri', 'Usa l’annuncio dell’area di lavoro', 'OpenAI può elaborare questi estratti per l’analisi.', 'Analizza', 'L’analisi è al momento indisponibile.', 'Copertura dei riscontri', 'Requisito obbligatorio · 3 punti. Altri criteri · 1 punto. I riscontri parziali contano per metà.', 'Nessun requisito verificabile trovato.', ['Obbligatorio', 'Preferenziale', 'Non specificato'], ['Supportato', 'Parzialmente supportato', 'Nessun riscontro nell’estratto']],
} as const;

export function CareerMatchPanel({ language, currentVacancy, balance, starter, onSpend }: {
  language: ProductLocale; currentVacancy: string; balance: number; starter: boolean; onSpend: () => void;
}) {
  const [title, vacancyLabel, evidenceLabel, useVacancy, consentLabel, analyse, unavailable, score, formula, noRequirements, priorities, levels] = labels[language];
  const [vacancy, setVacancy] = useState('');
  const [evidence, setEvidence] = useState('');
  const [consent, setConsent] = useState(false);
  const [assessment, setAssessment] = useState<CareerMatch>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const excerpts = careerMatchInput.safeParse({ vacancy, evidence });
  const credits = starter ? starterCareerActionCredits.match : careerActionCredits.match;

  async function run() {
    if (!excerpts.success || !consent || busy || balance < credits) return;
    setBusy(true);
    setError(false);
    setAssessment(undefined);
    try {
      const response = await fetch('/api/v2/career', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ action: 'match', language, consent, creditCost: credits, starter: starter || undefined, excerpts: excerpts.data }),
      });
      if (!response.ok) throw new Error('Job analysis unavailable');
      setAssessment((await response.json() as { assessment: CareerMatch }).assessment);
    } catch {
      setError(true);
    } finally {
      setConsent(false);
      setBusy(false);
      onSpend();
    }
  }

  return <details className="space-y-3 border-y py-3">
    <summary className="cursor-pointer font-semibold">{title}</summary>
    <fieldset disabled={busy} className="space-y-3">
      <label className="block">{vacancyLabel}<textarea rows={4} maxLength={8000} className="block w-full rounded border p-2"
        value={vacancy} onChange={event => { setVacancy(event.target.value); setConsent(false); }} /></label>
      {currentVacancy.trim() && <button type="button" className="underline" onClick={() => {
        setVacancy(currentVacancy.slice(0, 8000)); setConsent(false);
      }}>{useVacancy}</button>}
      <label className="block">{evidenceLabel}<textarea rows={4} maxLength={4000} className="block w-full rounded border p-2"
        value={evidence} onChange={event => { setEvidence(event.target.value); setConsent(false); }} /></label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} />{consentLabel}
      </label>
      <button type="button" className="rounded border px-3 py-2 disabled:opacity-50" onClick={() => void run()}
        disabled={!excerpts.success || !consent || balance < credits}>{analyse} · {credits} Credits</button>
    </fieldset>
    {error && <p role="alert">{unavailable}</p>}
    {assessment && <div className="space-y-2" aria-live="polite">
      {assessment.score === null ? <p>{noRequirements}</p> : <>
        <p className="font-medium">{score} · {assessment.score}/100</p>
        <p className="text-sm">{formula}</p>
        <ul className="space-y-2">{assessment.requirements.map(item => <li key={item.quote} className="break-words rounded border p-2">
          <p className="font-medium">{item.quote}</p>
          <p className="text-sm">{priorities[matchPriorities.indexOf(item.priority)]} · {levels[matchEvidenceLevels.indexOf(item.level)]}</p>
          {item.evidence && <blockquote className="mt-1 border-l-2 pl-2 text-sm">{item.evidence}</blockquote>}
        </li>)}</ul>
      </>}
    </div>}
  </details>;
}
