'use client';

import { useState } from 'react';
import { careerActionCredits, rankCareerJobs, type CareerDossier, type CareerJob, type CareerMessage } from '@/lib/career-assistant';
import { letterDraftInput, type LetterDraftInput } from '@/lib/letter-draft';
import { letterReviewCopy, letterStyleHints } from '@/lib/letter-style-review';
import type { ProductLocale } from '@/lib/product-locale';
import { readLocalDocuments } from '@/lib/local-vault';
import { readLocalRecord } from '@/lib/local-workspace';

const labels = {
  de: ['Stellensuche und Bewerbungscoach', 'Dein Berufsziel und deine Fähigkeiten', 'Regionen, mit Kommas getrennt', 'Schreibprobe oder gewünschter Ton', 'Stellen suchen', 'Derzeit keine passenden Stellen aus diesen Arbeitgeberfeeds.', 'Übereinstimmungen', 'Inserat übernehmen', 'Profil- und Stilchat', 'Schreib dem Coach oder bitte ihn um eine Einstiegsfrage.', 'Senden', 'Bewerbungsmappe entwerfen', 'Lebenslauf', 'Motivationsschreiben', 'Bewerbungs-E-Mail', 'Prüfliste', 'ZIP mit Word-Dateien herunterladen', 'Nur gewünschte lokale Anhänge einschliessen', 'Ich erlaube OpenAI, die für diese Aktion vorbereiteten Texte zu verarbeiten. Entferne vorher sensible und unnötige Angaben.', 'Für die Mappe sind Lebenslauftext und Stellenanzeige erforderlich.', 'Bitte prüfe die Entwürfe und ergänze fehlende Angaben vor dem Versand.', 'Diese Aktion war gerade nicht möglich. Prüfe Pass, Guthaben und KI-Freigabe.', 'Verfügbare Arbeitgeberfeeds', 'Bearbeitung läuft …', 'Aktive Abos und Wochenpässe schalten diese Funktionen frei.'],
  en: ['Job search and application coach', 'Your career goals and skills', 'Regions, separated by commas', 'Writing sample or preferred tone', 'Find jobs', 'No matching jobs from these employer feeds at the moment.', 'Matches', 'Use this vacancy', 'Profile and writing-style chat', 'Message the coach or ask for a first question.', 'Send', 'Draft the application pack', 'CV', 'Cover letter', 'Application email', 'Review checklist', 'Download ZIP with Word files', 'Include selected local attachments only', 'I allow OpenAI to process the text prepared for this action. Remove sensitive and unnecessary information first.', 'A CV text and vacancy description are required for the pack.', 'Review the drafts and fill in missing details before sending.', 'This action is unavailable. Check your pass, credit balance and AI access.', 'Available employer feeds', 'Working …', 'An active subscription or week pass unlocks these features.'],
  fr: ['Recherche d’emploi et aide à la candidature', 'Vos objectifs professionnels et compétences', 'Régions séparées par des virgules', 'Exemple de rédaction ou ton souhaité', 'Rechercher des postes', 'Aucune offre correspondante dans ces flux pour le moment.', 'Points communs', 'Utiliser cette annonce', 'Dialogue sur votre profil et votre style', 'Écrivez au coach ou demandez-lui une première question.', 'Envoyer', 'Préparer le dossier de candidature', 'CV', 'Lettre de motivation', 'Courriel de candidature', 'Points à vérifier', 'Télécharger le ZIP avec les fichiers Word', 'Inclure uniquement les pièces locales sélectionnées', 'J’autorise OpenAI à traiter les textes préparés pour cette action. Retirez au préalable les informations sensibles et superflues.', 'Le dossier nécessite le texte du CV et de l’annonce.', 'Relisez les brouillons et complétez les informations manquantes avant l’envoi.', 'Cette action est indisponible. Vérifiez votre pass, vos crédits et votre accès IA.', 'Flux employeurs disponibles', 'Traitement en cours…', 'Ces fonctions nécessitent un abonnement ou un pass hebdomadaire actif.'],
  it: ['Ricerca di lavoro e supporto alla candidatura', 'I tuoi obiettivi professionali e le tue competenze', 'Regioni separate da virgole', 'Esempio di scrittura o tono desiderato', 'Cerca offerte', 'Nessuna offerta corrispondente in questi elenchi per ora.', 'Corrispondenze', 'Usa questo annuncio', 'Chat sul profilo e sullo stile di scrittura', 'Scrivi al coach o chiedigli una prima domanda.', 'Invia', 'Prepara il dossier di candidatura', 'Curriculum', 'Lettera di motivazione', 'E-mail di candidatura', 'Elementi da verificare', 'Scarica ZIP con file Word', 'Includi solo gli allegati locali selezionati', 'Autorizzo OpenAI a elaborare il testo preparato per questa azione. Prima rimuovi i dati sensibili e superflui.', 'Per il dossier servono il testo del CV e dell’annuncio.', 'Rivedi le bozze e completa i dati mancanti prima di inviarle.', 'Operazione non disponibile. Verifica il pass, i crediti e l’accesso all’IA.', 'Elenchi di datori di lavoro disponibili', 'Elaborazione in corso…', 'Per queste funzioni serve un abbonamento o un pass settimanale attivo.'],
} as const;

const limitedResults = {
  de: 'Ein Teil der Inserate fehlt wegen der Grösse der Feeds.',
  en: 'Some vacancies were omitted because of feed size.',
  fr: 'Certaines offres manquent en raison de la taille des flux.',
  it: 'Alcune offerte mancano a causa delle dimensioni degli elenchi.',
} as const;

const jobUnavailable = {
  de: 'Die Stellenangaben sind gerade nicht abrufbar. Versuche es später erneut.',
  en: 'Job information is temporarily unavailable. Please try again later.',
  fr: 'Les informations sur le poste sont temporairement indisponibles. Réessayez plus tard.',
  it: 'Le informazioni sull’offerta non sono al momento disponibili. Riprova più tardi.',
} as const;

const documentKeys = ['cv', 'letter', 'email', 'review'] as const;
const inputClass = 'block w-full rounded-lg border border-slate-300 p-2 text-slate-900';
const buttonClass = 'rounded-lg border border-slate-800 px-3 py-2 disabled:opacity-50';

export function CareerWorkspace({ userId, language, values, balance, paidPass, onJob, onSpend }: {
  userId: string;
  language: ProductLocale;
  values: LetterDraftInput;
  balance: number;
  paidPass: boolean;
  onJob: (text: string) => void;
  onSpend: () => void;
}) {
  const [title, preferencesLabel, regionLabel, styleLabel, searchLabel, noJobs, matchesLabel, useJobLabel,
    chatLabel, messageLabel, sendLabel, dossierLabel, cvLabel, letterLabel, emailLabel, reviewLabel, downloadLabel,
    attachmentLabel, consentLabel, requirements, proofread, unavailable, sourceLabel, working, locked] = labels[language];
  const cv = values.cv;
  const dossierInput = letterDraftInput.safeParse(values);
  const docLabels = [cvLabel, letterLabel, emailLabel, reviewLabel];
  const [preferences, setPreferences] = useState('');
  const [region, setRegion] = useState('');
  const [style, setStyle] = useState('');
  const [jobs, setJobs] = useState<ReturnType<typeof rankCareerJobs> | null>(null);
  const [omitted, setOmitted] = useState(0);
  const [sources, setSources] = useState<{ employer: string; available: boolean }[]>([]);
  const [messages, setMessages] = useState<CareerMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [dossier, setDossier] = useState<CareerDossier>();
  const [consent, setConsent] = useState(false);
  const [documents, setDocuments] = useState<Awaited<ReturnType<typeof readLocalDocuments>>>([]);
  const [attachments, setAttachments] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function search() {
    setBusy(true);
    setError('');
    setJobs(null);
    setSources([]);
    setOmitted(0);
    try {
      const response = await fetch('/api/v2/career/jobs', { cache: 'no-store' });
      const data = await response.json() as { jobs: CareerJob[]; sources: typeof sources; omitted?: number };
      if (Array.isArray(data.sources)) setSources(data.sources);
      if (!response.ok) throw new Error();
      setOmitted(data.omitted ?? 0);
      setJobs(rankCareerJobs(data.jobs, cv, preferences, region));
    } catch {
      setError(jobUnavailable[language]);
    } finally {
      setBusy(false);
    }
  }

  async function takeJob(result: CareerJob) {
    setBusy(true);
    setError('');
    try {
      let fullJob = result;
      if (result.id && result.board) {
        const query = new URLSearchParams({ id: String(result.id), board: result.board });
        const response = await fetch('/api/v2/career/jobs?' + query, { cache: 'no-store' });
        if (!response.ok) throw new Error();
        fullJob = (await response.json() as { job: CareerJob }).job;
      }
      onJob([fullJob.title, fullJob.employer, fullJob.location, fullJob.url, fullJob.description].join('\n'));
    } catch {
      setError(jobUnavailable[language]);
    } finally {
      setBusy(false);
    }
  }

  async function generate(action: 'chat' | 'dossier') {
    if (busy || !consent || !paidPass || balance < careerActionCredits[action] ||
        (action === 'dossier' && !dossierInput.success)) return;
    const history: CareerMessage[] = [...messages.slice(-8), { role: 'user', text: draft.trim() }];
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/v2/career', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ action, language, consent, creditCost: careerActionCredits[action],
          ...(action === 'chat' ? { cv, preferences, style, history } : { application: dossierInput.data }) }),
      });
      if (!response.ok) throw new Error();
      const result = await response.json() as { reply?: string; dossier?: CareerDossier };
      if (action === 'chat' && result.reply) {
        setMessages([...messages, { role: 'user', text: draft.trim() }, { role: 'assistant', text: result.reply }]);
        setDraft('');
      } else if (action === 'dossier' && result.dossier) {
        setDossier(result.dossier);
        setAttachments([]);
        setDocuments(await readLocalRecord('documents:' + userId).then(readLocalDocuments).catch(() => []));
      }
    } catch {
      setError(unavailable);
    } finally {
      setConsent(false);
      onSpend();
      setBusy(false);
    }
  }

  async function download() {
    if (!dossier || busy) return;
    setBusy(true);
    setError('');
    try {
      const [{ default: JSZip }, { Document, Packer, Paragraph }] = await Promise.all([import('jszip'), import('docx')]);
      const zip = new JSZip();
      await Promise.all(documentKeys.map(async (key, index) => {
        const children = dossier[key].split(/\r?\n/).map(line => new Paragraph(line));
        const doc = await Packer.toBlob(new Document({ sections: [{ children }] }));
        zip.file((index + 1) + '-' + key + '.docx', doc);
      }));
      const folder = attachments.length ? zip.folder('attachments') : null;
      for (const entry of documents.filter(item => attachments.includes(item.id))) {
        const filename = entry.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_');
        folder?.file(entry.id + '-' + filename, entry.file);
      }
      const url = URL.createObjectURL(await zip.generateAsync({ type: 'blob' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'motivationsboost-application.zip';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError(unavailable);
    } finally {
      setBusy(false);
    }
  }

  return <section className="space-y-4 rounded-xl border p-5">
    <h2 className="text-xl font-semibold">{title}</h2>
      <label className="block">{preferencesLabel}<textarea className={inputClass} rows={2} maxLength={2000} value={preferences} onChange={event => setPreferences(event.target.value)} /></label>
      <label className="block">{regionLabel}<input className={inputClass} placeholder="Bern, Zürich" maxLength={160} value={region} onChange={event => setRegion(event.target.value)} /></label>
      <button type="button" className={buttonClass} disabled={busy || (!preferences.trim() && !cv.trim() && !region.trim())} onClick={() => void search()}>{searchLabel}</button>
      {!!sources.length && <p className="text-sm">{sourceLabel} {sources.filter(source => source.available).length}/{sources.length} · {sources.map(source => (source.available ? '✓ ' : '✗ ') + source.employer).join(' · ')}</p>}
      {omitted > 0 && <p className="text-sm">{limitedResults[language]}</p>}
      {jobs && <div className="space-y-2">
        {jobs.length === 0 ? <p>{noJobs}</p> : <ul className="space-y-3">{jobs.map(({ job: result, matches }) => <li key={result.url} className="rounded border p-3">
          <a className="font-medium underline" href={result.url} target="_blank" rel="noopener noreferrer">{result.title}</a>
          <p>{result.employer} · {result.location}</p>
          <p className="text-sm">{matchesLabel} · {matches.join(', ')}</p>
          {(result.description || result.id) && <button type="button" className="underline" disabled={busy} onClick={() => void takeJob(result)}>{useJobLabel}</button>}
        </li>)}</ul>}
      </div>}
      {!paidPass ? <p className="text-sm">{locked}</p> : <>
      <label className="block">{styleLabel}<textarea className={inputClass} rows={3} maxLength={2400} value={style} onChange={event => setStyle(event.target.value)} /></label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} />{consentLabel}</label>
      <h3 className="font-semibold">{chatLabel}</h3>
      {!!messages.length && <ol className="space-y-2" aria-live="polite">
        {messages.map((message, index) => <li key={index} className={message.role === 'assistant' ? 'whitespace-pre-wrap rounded bg-slate-100 p-2' : 'whitespace-pre-wrap rounded border p-2'}>{message.text}</li>)}
      </ol>}
      <label className="block">{messageLabel}<textarea className={inputClass} rows={2} maxLength={2400} value={draft} onChange={event => setDraft(event.target.value)} /></label>
      <button type="button" className={buttonClass} disabled={!draft.trim() || !consent || busy || balance < careerActionCredits.chat} onClick={() => void generate('chat')}>
        {sendLabel} · {careerActionCredits.chat} Credits
      </button>
      <div className="space-y-2 border-t pt-4">
        {!dossierInput.success && <p className="text-sm">{requirements}</p>}
        <button type="button" className={buttonClass} disabled={!consent || busy || !dossierInput.success || balance < careerActionCredits.dossier} onClick={() => void generate('dossier')}>
          {dossierLabel} · {careerActionCredits.dossier} Credits
        </button>
      </div>
      {dossier && <div className="space-y-3">
        <p className="text-sm">{proofread}</p>
        {documentKeys.map((key, index) => <label key={key} className="block">{docLabels[index]}
          <textarea className={inputClass} rows={6} value={dossier[key]} onChange={event => setDossier({ ...dossier, [key]: event.target.value })} />
        </label>)}
        {letterStyleHints(dossier.letter, language).map(hint => <p key={hint} className="text-sm">{letterReviewCopy[language].heading}. {hint}</p>)}
        {!!documents.length && <fieldset><legend>{attachmentLabel}</legend>
          {documents.map(item => <label key={item.id} className="flex gap-2">
            <input type="checkbox" checked={attachments.includes(item.id)} onChange={event => setAttachments(current => event.target.checked ? [...current, item.id] : current.filter(id => id !== item.id))} />
            {item.name}
          </label>)}
        </fieldset>}
        <button type="button" className={buttonClass} disabled={busy} onClick={() => void download()}>{downloadLabel}</button>
      </div>}
      </>}
      {busy && <p role="status">{working}</p>}
      {error && <p role="alert">{error}</p>}
  </section>;
}
