'use client';

import { CareerDirectoryLinks } from './career-directory-links';
import { BackgroundRadar } from './background-radar';
import { CareerPlan, CareerTraining } from './career-training';
import { TrainingSearch } from './training-search';
import { CareerVoice } from './career-voice';
import { LinkedInReview } from './linkedin-review';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { careerActionCredits, detailedCareerChatCredits, rankCareerJobs, starterCareerActionCredits, swissSearchCities, type JobRadius, type CareerDossier, type CareerJob } from '@/lib/career-assistant';
import { billingWorkspacePath } from '@/lib/workspace-routes';
import { addCareerConversation, careerChatHistory, careerChatTopics, careerMemoryKey, careerMessageSchema, careerProfileFields, emptyCareerMemory, jobRadarFrequencies, readCareerMemory, selectCareerEvidence, selectCareerSummaries, type CareerChatTopic, type CareerMemory } from '@/lib/career-memory';
import { WebJobSearch } from './web-job-search';
import { careerWorkspaceCopy } from '@/lib/career-workspace-copy';
import { letterDraftInput, type LetterDraftInput } from '@/lib/letter-draft';
import { letterReviewCopy, letterStyleHints } from '@/lib/letter-style-review';
import type { ProductLocale } from '@/lib/product-locale';
import { readLocalDocuments } from '@/lib/local-vault';
import { readLocalRecord, updateLocalRecord } from '@/lib/local-workspace';
import { reviewForDocument, type ApplicationReview, type ReviewDocumentKind } from '@/lib/application-privacy-notice';
import { createApplicationDocument } from '@/lib/application-document-export';
import { productDraftCopy } from '@/lib/product-draft-copy';
import { ApplicationReviewEditor } from './application-review';
import { CareerMatchPanel } from './career-match';
import { recordProductEvent } from '@/lib/site-telemetry';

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
type JobSearch = {
  results: ReturnType<typeof rankCareerJobs>;
  sources: { employer: string; available: boolean }[];
  omitted: number;
  newUrls?: string[];
};

function searchPreferences(profile: CareerMemory['profile']) {
  return [profile.goals, profile.skills, profile.workPreferences].join(' ').trim();
}

async function fetchJobs(profile: string, preferences: string, region: string, radius?: JobRadius): Promise<JobSearch> {
  const response = await fetch('/api/v2/career/jobs', { cache: 'no-store' });
  const data = await response.json() as { jobs: CareerJob[]; sources: JobSearch['sources']; omitted?: number };
  if (!response.ok && !Array.isArray(data.sources)) throw new Error('Job search unavailable');
  return { results: rankCareerJobs(data.jobs, profile, preferences, region, radius), sources: data.sources, omitted: data.omitted ?? 0 };
}

export function CareerWorkspace({ userId, language, documentLanguage, reviewNotice, onReviewChange, profileSettings,
  values, balance, paidPass, starterBalance, starterReady, paidExpansion, showPlans, onJob, onSpend }: {
  userId: string;
  language: ProductLocale;
  documentLanguage: ProductLocale;
  reviewNotice: ApplicationReview;
  onReviewChange: (next: ApplicationReview) => void;
  profileSettings: ReactNode;
  values: LetterDraftInput;
  balance: number;
  paidPass: boolean;
  starterBalance: number;
  starterReady: boolean;
  paidExpansion: boolean;
  showPlans: boolean;
  onJob: (text: string) => void;
  onSpend: () => void;
}) {
  const [searchHeading, , regionLabel, styleLabel, searchLabel, noJobs, matchesLabel, useJobLabel,
    , , sendLabel, dossierLabel, cvLabel, letterLabel, emailLabel, reviewLabel, downloadLabel,
    attachmentLabel, consentLabel, requirements, proofread, unavailable, sourceLabel, working, locked] = labels[language];
  const cv = values.cv;
  const copy = careerWorkspaceCopy[language];
  const chatInput = useRef<HTMLTextAreaElement>(null);
  const memoryKey = careerMemoryKey(userId);
  const dossierInput = letterDraftInput.safeParse(values);
  const docLabels = [cvLabel, letterLabel, emailLabel, reviewLabel];
  const [memory, setMemory] = useState<CareerMemory>();
  const [profile, setProfile] = useState(emptyCareerMemory.profile);
  const [keywords, setKeywords] = useState('');
  const [searchCity, setSearchCity] = useState<JobRadius['city'] | ''>('');
  const [searchRadius, setSearchRadius] = useState(30);
  const [region, setRegion] = useState(emptyCareerMemory.region);
  const [style, setStyle] = useState(emptyCareerMemory.style);
  const [radarFrequency, setRadarFrequency] = useState<(typeof jobRadarFrequencies)[number]>('off');
  const [memoryNotice, setMemoryNotice] = useState<'saved' | 'storageError'>();
  const [jobs, setJobs] = useState<JobSearch | null>(null);
  const [chatJobs, setChatJobs] = useState<JobSearch>();
  const [topic, setTopic] = useState<CareerChatTopic>('general');
  const [draft, setDraft] = useState('');
  const [dossier, setDossier] = useState<CareerDossier>();
  const [chatConsent, setChatConsent] = useState(false);
  const [dossierConsent, setDossierConsent] = useState(false);
  const [detailedChat, setDetailedChat] = useState(false);
  const [includeEvidence, setIncludeEvidence] = useState(false);
  const [includeSummaries, setIncludeSummaries] = useState(false);
  const [includeHistory, setIncludeHistory] = useState(false);
  const [includeProfile, setIncludeProfile] = useState(false);
  const [includeStyle, setIncludeStyle] = useState(false);
  const [documents, setDocuments] = useState<Awaited<ReturnType<typeof readLocalDocuments>>>([]);
  const [attachments, setAttachments] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lastRadarAttempt = useRef<string>();
  const preferences = searchPreferences(profile);
  const messages = memory?.messages ?? [];
  const useStarter = starterReady && !paidPass;
  const availableBalance = useStarter ? starterBalance : balance;
  const detailed = detailedChat && paidPass && paidExpansion;
  const summaries = selectCareerSummaries(memory, draft, detailed);
  const selectedEvidence = selectCareerEvidence((values.evidence ?? []).filter(item =>
    ['qualification', 'experience', 'confirmedSkill', 'transferableSkill'].includes(item.kind)), draft, detailed);
  const chatCost = detailed ? detailedCareerChatCredits : useStarter ? starterCareerActionCredits.chat : careerActionCredits.chat;
  const canChat = paidPass || (useStarter && starterBalance >= chatCost);
  const canUseAdvanced = useStarter || paidExpansion;

  useEffect(() => {
    let active = true;
    void readLocalRecord(memoryKey).then(readCareerMemory).then(current => {
      if (!active) return;
      setMemory(current);
      setProfile(current.profile);
      setRegion(current.region);
      setStyle(current.style);
      setRadarFrequency(current.radar?.frequency ?? 'off');
    }).catch(() => { if (active) setMemoryNotice('storageError'); });
    return () => { active = false; };
  }, [memoryKey]);

  useEffect(() => {
    if (busy || !memory?.radar || memory.radar.frequency === 'off') return;
    const radar = memory.radar;
    const terms = searchPreferences(memory.profile);
    if (!terms && !memory.region.trim()) return;
    const delay = (radar.frequency === 'daily' ? 1 : 7) * 86_400_000;
    const due = (radar.lastChecked ?? 0) + delay;
    const attempt = JSON.stringify([memoryKey, radar.frequency, radar.lastChecked, terms, memory.region]);
    if (lastRadarAttempt.current === attempt) return;
    if (due - Date.now() > 2_000_000_000) return;
    const timer = window.setTimeout(async () => {
      lastRadarAttempt.current = attempt;
      const lastChecked = Date.now();
      setBusy(true);
      setError('');
      try {
        const result = await fetchJobs('', terms, memory.region);
        const healthy = result.sources.some(source => source.available);
        const currentUrls = result.results.map(({ job }) => job.url);
        const previous = radar.seen ?? [];
        const newUrls = radar.seen ? currentUrls.filter(url => !previous.includes(url)) : [];
        const seen = healthy ? [...new Set([...currentUrls, ...previous])].slice(0, 200) : radar.seen;
        if (await saveMemory(current => ({ ...current, radar: { ...radar, lastChecked, seen } }))) {
          setJobs({ ...result, newUrls });
          if (!healthy) setError(jobUnavailable[language]);
          else recordProductEvent('job_radar');
        }
      } catch {
        await saveMemory(current => ({ ...current, radar: { ...radar, lastChecked } }));
        setError(jobUnavailable[language]);
      } finally {
        setBusy(false);
      }
    }, Math.max(0, due - Date.now()));
    return () => window.clearTimeout(timer);
  }, [busy, memory, language]);

  async function saveMemory(change: (current: CareerMemory) => CareerMemory) {
    if (!memory) return false;
    try {
      const next = await updateLocalRecord(memoryKey, stored => {
        const current = readCareerMemory(stored);
        if (current.revision !== memory.revision) throw new Error('Career memory changed');
        return { ...change(current), revision: crypto.randomUUID() };
      });
      setMemory(next);
      setMemoryNotice('saved');
      return true;
    } catch {
      setMemoryNotice('storageError');
      return false;
    }
  }

  async function updateProfile(clear: boolean) {
    if (clear && !window.confirm(copy.confirmClear)) return;
    setBusy(true);
    try {
      if (await saveMemory(current => clear ? emptyCareerMemory : {
        ...current, profile, region, style,
        radar: current.radar?.frequency === radarFrequency && current.region === region &&
          searchPreferences(current.profile) === preferences ? current.radar : { frequency: radarFrequency },
      }) && clear) {
        setProfile(emptyCareerMemory.profile);
        setRegion('');
        setKeywords('');
        setSearchCity('');
        setStyle('');
        setRadarFrequency('off');
        lastRadarAttempt.current = undefined;
        setDraft('');
        setJobs(null);
        setChatJobs(undefined);
        setChatConsent(false);
        setIncludeHistory(false);
        setIncludeSummaries(false);
        setIncludeEvidence(false);
        setDetailedChat(false);
        setIncludeProfile(false);
        setIncludeStyle(false);
      }
    } finally {
      setBusy(false);
    }
  }

  async function search() {
    setBusy(true);
    setError('');
    setJobs(null);
    try {
      const result = await fetchJobs(keywords.trim() ? '' : cv, keywords.trim() || preferences, searchCity ? '' : region, searchCity ? { city: searchCity, km: searchRadius } : undefined);
      setJobs(result);
      if (!result.sources.some(source => source.available)) throw new Error('No employer feed available');
      recordProductEvent('job_search');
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
    const chat = action === 'chat';
    const consent = chat ? chatConsent : dossierConsent;
    const cost = chat ? chatCost : careerActionCredits.dossier;
    if (busy || !consent || (chat ? !canChat : !paidPass) || availableBalance < cost ||
        (chat && (!draft.trim() || !memory)) ||
        (action === 'dossier' && !dossierInput.success)) return;
    const history = careerChatHistory(messages, draft, includeHistory, detailed);
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/v2/career', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ action, language: chat ? language : documentLanguage, consent, creditCost: cost,
          ...(chat ? { topic: canUseAdvanced ? topic : 'general', starter: useStarter || undefined, detailed: detailed || undefined, history, documentEvidence: includeEvidence ? selectedEvidence : undefined, summaries: includeSummaries ? summaries : undefined, profile: includeProfile ? memory?.profile : undefined,
            writingPreference: includeStyle ? memory?.style : undefined } : { application: dossierInput.data }) }),
      });
      if (!response.ok) throw new Error();
      const result = await response.json() as { reply?: string; dossier?: CareerDossier; jobSearch?: JobSearch };
      if (chat && result.reply) {
        const answer = careerMessageSchema.parse({ role: 'assistant', text: result.reply });
        if (await saveMemory(current => addCareerConversation(current, history.at(-1)!, answer))) {
          setDraft('');
          setChatJobs(result.jobSearch);
        }
      } else if (action === 'dossier' && result.dossier) {
        setDossier(result.dossier);
        setAttachments([]);
        setDocuments(await readLocalRecord('documents:' + userId).then(readLocalDocuments).catch(() => []));
      }
    } catch {
      setError(unavailable);
    } finally {
      if (chat) setChatConsent(false);
      else setDossierConsent(false);
      onSpend();
      setBusy(false);
    }
  }

  async function download() {
    if (!dossier || busy) return;
    setBusy(true);
    setError('');
    try {
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      await Promise.all(documentKeys.map(async (key, index) => {
        const text = key === 'review' ? dossier[key] : reviewForDocument(dossier[key], key, reviewNotice, documentLanguage);
        const doc = await createApplicationDocument(text, 'docx');
        zip.file((index + 1) + '-' + key + '.docx', doc);
      }));
      const folder = attachments.length ? zip.folder('attachments') : null;
      for (const entry of documents.filter(item => attachments.includes(item.id))) {
        const filename = entry.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_');
        folder?.file(entry.id + '-' + filename, entry.file);
      }
      const url = URL.createObjectURL(await zip.generateAsync({ type: 'blob' }));
      if (reviewNotice.active && reviewNotice.enabled.some(kind => dossier[kind].trim())) recordProductEvent('review_export');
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

  async function downloadDossierPdf(key: ReviewDocumentKind) {
    if (!dossier || busy) return;
    setBusy(true);
    setError('');
    try {
      const text = reviewForDocument(dossier[key], key, reviewNotice, documentLanguage);
      const url = URL.createObjectURL(await createApplicationDocument(text, 'pdf'));
      if (reviewNotice.active && reviewNotice.enabled.includes(key)) recordProductEvent('review_export');
      const link = document.createElement('a');
      link.href = url;
      link.download = key + '.pdf';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError(productDraftCopy[language].unsupportedPdf);
    } finally {
      setBusy(false);
    }
  }

  function renderJobResults({ results, sources, omitted, newUrls }: JobSearch) {
    const available = sources.filter(source => source.available).length;
    return <div className="space-y-2">
      {!!sources.length && <p className="text-sm">{sourceLabel} {available}/{sources.length} · {sources.map(source => (source.available ? '✓ ' : '✗ ') + source.employer).join(' · ')}</p>}
      {omitted > 0 && <p className="text-sm">{limitedResults[language]}</p>}
      {!!results.length && <ul className="space-y-3">{results.map(({ job, matches, criteriaCoverage }) => <li key={job.url} className="rounded border p-3">
        <a className="font-medium underline" href={job.url} target="_blank" rel="noopener noreferrer">{job.title}</a>
        <p>{job.employer} · {job.location}</p>
        {newUrls?.includes(job.url) && <p className="text-sm font-medium">{copy.radarNew}</p>}
        {criteriaCoverage !== null && <p className="text-sm">{copy.criteria} · {criteriaCoverage}/100</p>}
        {!!matches.length && <p className="text-sm">{matchesLabel} · {matches.join(', ')}</p>}
        {(job.description || job.id) && <button type="button" className="underline" disabled={busy} onClick={() => void takeJob(job)}>{useJobLabel}</button>}
      </li>)}</ul>}
    </div>;
  }

  return <section className="space-y-4 rounded-xl border p-5">
    <h2 className="text-xl font-semibold">{copy.title}</h2>
    <div className="space-y-3">
      <h3 className="font-semibold">{copy.chat}</h3>
      {!!messages.length && <ol className="max-h-96 space-y-2 overflow-y-auto" aria-label={copy.transcript} aria-live="polite">
        {messages.map((message, index) => <li key={index} className={message.role === 'assistant' ? 'whitespace-pre-wrap break-words rounded bg-slate-100 p-2' : 'whitespace-pre-wrap break-words rounded border p-2'}>{message.text}</li>)}
      </ol>}
      {chatJobs && renderJobResults(chatJobs)}
      {useStarter && <p className="text-sm" aria-live="polite">{copy.starter.replace('{n}', String(starterBalance))}</p>}
      {!canChat ? <p className="text-sm">{useStarter ? copy.used : locked}
        {showPlans && <> <a className="underline" href={billingWorkspacePath}>{copy.plans}</a></>}
      </p> : <fieldset disabled={busy || !memory} className="space-y-3">
        {canUseAdvanced && <label className="block">{copy.topic}<select className={inputClass} value={topic} onChange={event => setTopic(event.target.value as CareerChatTopic)}>
          {careerChatTopics.map((item, index) => <option key={item} value={item}>{copy.topics[index]}</option>)}
        </select></label>}
        {paidPass && paidExpansion && <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={detailed} onChange={event => { setDetailedChat(event.target.checked); setChatConsent(false); }} />
          {copy.detailed}
        </label>}
        <label className="block">{copy.question}<textarea ref={chatInput} className={inputClass} rows={3} maxLength={2400} value={draft} onChange={event => { setDraft(event.target.value); setChatConsent(false); }} /></label>
        <CareerVoice locale={language} text={messages.findLast(item => item.role === 'assistant')?.text ?? ''}
          onDictate={text => { setDraft(current => [current, text].filter(Boolean).join(' ').slice(0, 2400)); setChatConsent(false); }} />
        {[
          { label: copy.history, checked: includeHistory, change: setIncludeHistory, available: messages.length > 0 },
          { label: copy.includeEvidence, checked: includeEvidence, change: setIncludeEvidence, available: selectedEvidence.length > 0 },
          { label: copy.includeSummaries, checked: includeSummaries, change: setIncludeSummaries, available: summaries.length > 0 },
          { label: copy.includeProfile, checked: includeProfile, change: setIncludeProfile, available: Object.values(memory?.profile ?? {}).some(Boolean) },
          { label: copy.includeStyle, checked: includeStyle, change: setIncludeStyle, available: Boolean(memory?.style) },
        ].filter(option => option.available).map(option => <label key={option.label} className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={option.checked} onChange={event => { option.change(event.target.checked); setChatConsent(false); }} />{option.label}
        </label>)}
        {(includeHistory || (includeEvidence && selectedEvidence.length > 0) || (includeSummaries && summaries.length > 0)) && <details className="rounded border p-2 text-sm">
          <summary className="cursor-pointer">{copy.selectedContext}</summary>
          <ul className="mt-2 space-y-1 break-words">
            {includeHistory && careerChatHistory(messages, draft, true, detailed).slice(0, -1).map((item, index) =>
              <li key={index}>{item.text}</li>)}
            {includeEvidence && selectedEvidence.map(item => <li key={item.kind + item.text}>{item.text}</li>)}
            {includeSummaries && summaries.map(item => <li key={item}>{item}</li>)}
          </ul>
        </details>}
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={chatConsent} onChange={event => setChatConsent(event.target.checked)} />{copy.consent}</label>
        <button type="button" className={buttonClass} disabled={!draft.trim() || !chatConsent || availableBalance < chatCost} onClick={() => void generate('chat')}>
          {sendLabel} · {chatCost} {chatCost === 1 ? 'Credit' : 'Credits'}
        </button>
      </fieldset>}
    </div>
    <div id="workspace-interview"><CareerTraining key={'interview:' + userId} locale={language} vacancy={values.job}
      onDraft={(nextTopic, text) => { setDraft(text); setTopic(nextTopic); setChatConsent(false); }} /></div>
    <div id="workspace-planning">{memory && <CareerPlan key={'plan:' + userId} locale={language} savedPlan={memory.plan} defaultGoal={profile.goals}
      onSave={plan => saveMemory(current => ({ ...current, plan }))}
      onDraft={(nextTopic, text) => { setDraft(text); setTopic(nextTopic); setChatConsent(false); }} />}</div>
    {process.env.NEXT_PUBLIC_MOTIVATIONS_BACKGROUND_RADAR_ENABLED === 'true' && <BackgroundRadar language={language} />}
    <TrainingSearch language={language} />
    <div id="workspace-linkedin"><LinkedInReview language={language} onDraft={text => { setDraft(text); setTopic('linkedin'); setChatConsent(false); chatInput.current?.focus(); }} /></div>
    <details className="space-y-3 border-y py-3">
      <summary className="cursor-pointer font-semibold">{copy.profile}</summary>
      <p className="text-sm">{copy.local}</p>
      <fieldset disabled={busy || !memory} className="grid gap-3 sm:grid-cols-2">
        {careerProfileFields.map((field, index) => <label key={field} className="block">{copy.fields[index]}
          <textarea className={inputClass} rows={2} maxLength={600} value={profile[field]} onChange={event => setProfile(current => ({ ...current, [field]: event.target.value }))} />
        </label>)}
        <label className="block">{styleLabel}<textarea className={inputClass} rows={2} maxLength={800} value={style} onChange={event => setStyle(event.target.value)} /></label>
        <label className="block">{regionLabel}<input className={inputClass} placeholder="Bern, Zürich" maxLength={200} value={region} onChange={event => setRegion(event.target.value)} /></label>
        <div className="space-y-2 sm:col-span-2">
          <h3 className="font-semibold">{copy.radar}</h3>
          <p className="text-sm">{copy.radarDescription}</p>
          <label className="block">{copy.frequency}<select className={inputClass} value={radarFrequency} onChange={event => setRadarFrequency(event.target.value as typeof radarFrequency)}>
            {jobRadarFrequencies.map((frequency, index) => <option value={frequency} key={frequency}>{copy.frequencies[index]}</option>)}
          </select></label>
          {memory?.radar?.lastChecked && <p className="text-sm">{copy.radarChecked} · {new Date(memory.radar.lastChecked).toLocaleString(language + '-CH')}</p>}
        </div>
        <div className="flex flex-wrap gap-3 sm:col-span-2">
          <button type="button" className={buttonClass} onClick={() => { setChatConsent(false); void updateProfile(false); }}>{copy.save}</button>
          <button type="button" className={buttonClass} onClick={() => void updateProfile(true)}>{copy.clear}</button>
        </div>
      </fieldset>
      {!!memory?.summaries?.length && <details className="space-y-2 text-sm">
        <summary className="cursor-pointer">{copy.savedSummaries} · {memory.summaries.length}</summary>
        <ul className="max-h-56 list-disc space-y-1 overflow-y-auto pl-5 break-words">{memory.summaries.map(item => <li key={item}>{item}</li>)}</ul>
        <button type="button" className={buttonClass} disabled={busy}
          onClick={() => { setChatConsent(false); void saveMemory(current => ({ ...current, summaries: [] })); }}>{copy.clearSummaries}</button>
      </details>}
      {profileSettings}
    </details>
    {memoryNotice && <p role={memoryNotice === 'storageError' ? 'alert' : 'status'}>{copy[memoryNotice]}</p>}
      <h3 id="workspace-jobs" className="font-semibold">{searchHeading}</h3>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block sm:col-span-2">{copy.searchKeywords}
          <input className={inputClass} value={keywords} maxLength={160} onChange={event => setKeywords(event.target.value)} />
        </label>
        <label className="block">{copy.radiusCity}<select className={inputClass} value={searchCity} onChange={event => {
          const value = event.target.value;
          setSearchCity(Object.hasOwn(swissSearchCities, value) ? value as JobRadius['city'] : '');
        }}>
          <option value="">{copy.radiusNone}</option>
          {Object.keys(swissSearchCities).map(city => <option key={city}>{city}</option>)}
        </select></label>
        {searchCity && <label className="block">{copy.radiusDistance}<select className={inputClass} value={searchRadius}
          onChange={event => setSearchRadius(Number(event.target.value))}>
          {[10, 20, 30, 50, 100].map(km => <option key={km} value={km}>{km} km</option>)}
        </select></label>}
      </div>
      {searchCity && <p className="text-sm">{copy.radiusExplanation}</p>}
      <button type="button" className={buttonClass} disabled={busy || (!keywords.trim() && !preferences.trim() && !cv.trim() && !region.trim() && !searchCity)} onClick={() => void search()}>{searchLabel}</button>
      <CareerDirectoryLinks language={language} mode="careers" />
      <WebJobSearch language={language} balance={balance} onSpend={onSpend} />
      {jobs && renderJobResults(jobs)}
      {jobs && !jobs.results.length && jobs.sources.some(source => source.available) && <p>{noJobs}</p>}
      {canUseAdvanced && (paidPass || (useStarter && starterBalance > 0)) && <CareerMatchPanel language={language}
        currentVacancy={values.job} balance={availableBalance} starter={useStarter} onSpend={onSpend} />}
      {paidPass && <>
      <div className="space-y-2 border-t pt-4">
        {!dossierInput.success && <p className="text-sm">{requirements}</p>}
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" disabled={busy} checked={dossierConsent} onChange={event => setDossierConsent(event.target.checked)} />{consentLabel}</label>
        <button type="button" className={buttonClass} disabled={!dossierConsent || busy || !dossierInput.success || balance < careerActionCredits.dossier} onClick={() => void generate('dossier')}>
          {dossierLabel} · {careerActionCredits.dossier} Credits
        </button>
      </div>
      {dossier && <div className="space-y-3">
        <p className="text-sm">{proofread}</p>
        {documentKeys.map((key, index) => <div key={key} className="space-y-2">
          <label className="block">{docLabels[index]}
            <textarea className={inputClass} rows={6} value={dossier[key]} onChange={event => setDossier({ ...dossier, [key]: event.target.value })} />
          </label>
          {key !== 'review' && <>
            <ApplicationReviewEditor kind={key} locale={language} documentLanguage={documentLanguage}
              value={reviewNotice} onChange={onReviewChange} documents={dossier} />
            <button type="button" className={buttonClass} disabled={busy || !dossier[key].trim()} onClick={() => void downloadDossierPdf(key)}>
              {docLabels[index]} · {productDraftCopy[language].downloadPdf}
            </button>
          </>}
        </div>)}
        {letterStyleHints(dossier.letter, documentLanguage).map(hint => <p key={hint} className="text-sm">{letterReviewCopy[language].heading}. {hint}</p>)}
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
