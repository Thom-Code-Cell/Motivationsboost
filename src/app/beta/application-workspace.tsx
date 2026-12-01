'use client';

import { recordGuideSignup } from '@/components/guide-entry';
import { guideWorkspaceAnchors, type GuideId } from '@/lib/career-guides';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createAuthClient } from 'better-auth/react';
import { Applications } from './applications';
import { ProductLanguagePicker, useProductLanguage } from '@/components/product-language';
import { authCopy } from '@/lib/product-auth-copy';
import { freeStartCopy } from '@/lib/free-start-copy';
import { legalCopy } from '@/lib/legal-translations';
import { productDraftCopy } from '@/lib/product-draft-copy';
import { isProductLocale, productLanguageHeader, productLocales, type ProductLocale } from '@/lib/product-locale';
import { LocalDocuments } from './local-documents';
import { CvStudio } from './cv-studio';
import { CareerWorkspace } from './career-workspace';
import { JobPostingImport } from './job-posting-import';
import { WorkspaceBackup } from './workspace-backup';
import { WeeklyTestCheckout } from './weekly-test-checkout';
import { SubscriptionCheckout } from './subscription-checkout';
import { applicationReviewSchema, defaultApplicationReview, reviewForDocument, reviewNoticeText, type ApplicationReview, type ReviewDocumentKind } from '@/lib/application-privacy-notice';
import { applicationReviewCopy } from '@/lib/application-review-copy';
import { createApplicationDocument, UnsupportedApplicationPdf, type ApplicationDocumentFormat } from '@/lib/application-document-export';
import { ApplicationReviewEditor, ApplicationReviewSettings } from './application-review';
import { recordProductEvent } from '@/lib/site-telemetry';
import { readLocalRecord, updateLocalRecord } from '@/lib/local-workspace';
import { guidedLetter, letterDraftInput, prepareExternalDraftInput } from '@/lib/letter-draft';
import { evidenceItem, evidenceKinds, type EvidenceItem } from '@/lib/letter-evidence';
import { letterStyleHints, letterReviewCopy } from '@/lib/letter-style-review';
import { letterCredits } from '@/lib/plans';
import { applicationWorkspacePath, billingWorkspacePath } from '@/lib/workspace-routes';

const auth = createAuthClient();
const fields = ['cv', 'job', 'motivation', 'example', 'contribution'] as const;
type Field = typeof fields[number];
type BetaUser = { id: string; name?: string | null; email?: string | null };
type CreditQuote = { available: boolean; cost: number; balance: number | null; paidBalance?: number; starterBalance?: number;
  starterFlexible?: boolean; paidPass?: boolean; paidExpansion?: boolean };
const creditCopy = {
  de: { cost: 'KI-Belegauswahl für', balance: 'Verfügbare Credits', unavailable: 'KI-Belegauswahl derzeit nicht verfügbar.', low: 'Dein Guthaben reicht für diese KI-Aktion nicht aus.', consent: 'Ich erlaube die Übermittlung meiner aufbereiteten Eingaben an OpenAI. Entferne zuvor unnötige personenbezogene Angaben.', action: 'KI-Belegauswahl starten', noTopUp: 'Deine lokalen Unterlagen bleiben zugänglich. Es werden keine Credits automatisch nachgekauft.' },
  en: { cost: 'AI evidence selection for', balance: 'Available credits', unavailable: 'AI evidence selection is currently unavailable.', low: 'Your balance is too low for this AI action.', consent: 'I allow my prepared inputs to be sent to OpenAI. Remove personal details that are unnecessary for the draft.', action: 'Start AI evidence selection', noTopUp: 'Your local documents remain accessible. Credits are never purchased automatically.' },
  fr: { cost: 'Sélection des éléments probants par IA pour', balance: 'Crédits disponibles', unavailable: 'La sélection par IA est indisponible pour le moment.', low: 'Votre solde est insuffisant pour cette action IA.', consent: 'J’autorise l’envoi de mes données préparées à OpenAI. Retirez les données personnelles inutiles au brouillon.', action: 'Lancer la sélection par IA', noTopUp: 'Vos documents locaux restent accessibles. Aucun crédit supplémentaire n’est acheté automatiquement.' },
  it: { cost: 'Selezione delle evidenze tramite IA per', balance: 'Crediti disponibili', unavailable: 'La selezione tramite IA non è al momento disponibile.', low: 'Il saldo è insufficiente per questa azione IA.', consent: 'Autorizzo l’invio a OpenAI dei dati preparati. Rimuovi i dati personali non necessari alla bozza.', action: 'Avvia la selezione tramite IA', noTopUp: 'I documenti locali rimangono accessibili. Non vengono acquistati crediti automaticamente.' },
} as const;
const details = ['action', 'result'] as const;
const outputLanguageLabels = {
  de: ['Sprache der Bewerbungsunterlagen', 'Wie Oberfläche'],
  en: ['Application document language', 'Same as interface'],
  fr: ['Langue des documents de candidature', 'Comme l’interface'],
  it: ['Lingua dei documenti di candidatura', 'Come l’interfaccia'],
} as const;
const outputLanguageNames = { de: 'Deutsch', en: 'English', fr: 'Français', it: 'Italiano' };
const emptyDraft: Record<Field | typeof details[number], string> = {
  cv: '', job: '', motivation: '', example: '', contribution: '', action: '', result: '',
};

function restoredDraft(stored: unknown): {
  values: typeof emptyDraft; letter: string; evidence: EvidenceItem[]; outputLanguage?: ProductLocale;
  reviewNotice?: ApplicationReview; applicationEmail?: string;
} {
  if (!stored || typeof stored !== 'object') return { values: emptyDraft, letter: '', evidence: [] as EvidenceItem[] };
  const result = stored as { values?: Partial<Record<keyof typeof emptyDraft, unknown>>; letter?: unknown; evidence?: unknown;
    outputLanguage?: unknown; reviewNotice?: unknown; applicationEmail?: unknown };
  const values = { ...emptyDraft };
  const evidence = Array.isArray(result.evidence) ? result.evidence.slice(0, 12).flatMap((item: unknown) => {
    if (!item || typeof item !== 'object' || !('kind' in item) || !('text' in item) || typeof item.text !== 'string') return [];
    const kind = evidenceItem.shape.kind.safeParse(item.kind);
    return kind.success ? [{ kind: kind.data, text: item.text.slice(0, 1200) }] : [];
  }) : [];
  for (const field of [...fields, ...details]) {
    const value = result.values?.[field];
    if (typeof value === 'string') values[field] = value.slice(0, 12000);
  }
  const reviewNotice = applicationReviewSchema.safeParse(result.reviewNotice);
  return { values, letter: typeof result.letter === 'string' ? result.letter.slice(0, 30000) : '', evidence,
    outputLanguage: typeof result.outputLanguage === 'string' && isProductLocale(result.outputLanguage) ? result.outputLanguage : undefined,
    reviewNotice: reviewNotice.success ? reviewNotice.data : undefined,
    applicationEmail: typeof result.applicationEmail === 'string' ? result.applicationEmail.slice(0, 12000) : undefined,
  };
}

export function ApplicationWorkspace({ android = false, billing = false, deletionRequested = false, flexibleStarter = false, initialSignup = false, guideTool }: {
  android?: boolean; billing?: boolean; deletionRequested?: boolean; flexibleStarter?: boolean; initialSignup?: boolean; guideTool?: GuideId;
} = {}) {
  return process.env.NEXT_PUBLIC_INTERNAL_TEST_MODE === 'true'
    ? <InternalBetaPage android={android} />
    : <AuthenticatedBetaPage android={android} billing={billing} deletionRequested={deletionRequested}
      flexibleStarter={flexibleStarter} initialSignup={initialSignup} guideTool={guideTool} />;
}

function InternalBetaPage({ android }: { android: boolean }) {
  const [signedIn, setSignedIn] = useState(false);
  const user = { id: 'internal-test-user', name: 'Interne Testperson', email: 'internal-test@localhost' };
  return signedIn
    ? <BetaWorkspace user={user} android={android} internal onSignOut={() => setSignedIn(false)} />
    : <main className="mx-auto max-w-3xl space-y-6 px-5 py-10">
        <Header />
        <InternalNotice />
        <section className="space-y-4 rounded-xl border p-6">
          <p>Der lokale Test verwendet eine Testanmeldung. Google, Datenbank, Payrexx und OpenAI werden nicht aufgerufen.</p>
          <button className="rounded-lg bg-slate-900 px-4 py-2 text-white" onClick={() => setSignedIn(true)}>Interne Testanmeldung starten</button>
        </section>
      </main>;
}

function AuthenticatedBetaPage({ android, billing, deletionRequested, flexibleStarter, initialSignup, guideTool }: {
  android: boolean; billing: boolean; deletionRequested: boolean; flexibleStarter: boolean; initialSignup: boolean; guideTool?: GuideId;
}) {
  const workspacePath = android ? '/android' : '/app';
  const legalRoot = android ? '/android' : '';
  const locale = useProductLanguage();
  const words = authCopy[locale];
  const { data: session, isPending } = auth.useSession();
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>(initialSignup ? 'signup' : 'signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const sessionId = session?.user.id;
  useEffect(() => {
    if (sessionId) { recordProductEvent('active'); void recordGuideSignup(); }
  }, [sessionId]);
  if (isPending) return <main lang={locale} className="mx-auto max-w-3xl px-5 py-10"><p>{words.checking}</p></main>;
  if (!session) return <main lang={locale} className="mx-auto max-w-3xl space-y-6 px-5 py-10">
    <Header />
    <form className="space-y-4 rounded-xl border p-6" onSubmit={async event => {
      event.preventDefault(); setBusy(true); setError(''); setNotice('');
      try {
        if (mode === 'reset') {
          const response = await fetch('/api/auth/request-password-reset', {
            method: 'POST', headers: { 'Content-Type': 'application/json', [productLanguageHeader]: locale },
            body: JSON.stringify({ email: email.trim(), redirectTo: `${window.location.origin}${legalRoot}/reset-password?lang=${locale}` }),
          });
          if (!response.ok) throw new Error(words.resetFailure);
          setNotice(words.resetSent);
          return;
        }
        const fetchOptions = { headers: { [productLanguageHeader]: locale } };
        const result = mode === 'signup'
          ? await auth.signUp.email({ name: name.trim(), email: email.trim(), password, ...((android || guideTool) ? { callbackURL: guideTool ? workspacePath + '?tool=' + guideTool + '&lang=' + locale : workspacePath } : {}) }, fetchOptions)
          : await auth.signIn.email({ email: email.trim(), password }, fetchOptions);
        if (result.error) throw new Error(words.failure);
        if (mode === 'signup' && process.env.NEXT_PUBLIC_EMAIL_VERIFICATION_REQUIRED === 'true') {
          setNotice(words.verify);
        }
      } catch (cause) { setError(cause instanceof Error && cause.message === words.resetFailure ? words.resetFailure : words.failure); }
      finally { setBusy(false); }
    }}>
      <p>{mode === 'reset' ? words.resetIntro : words.intro}</p>
      {mode === 'signup' && <>
        <p className="text-sm">{freeStartCopy[locale].text}</p>
        <label className="block space-y-1"><span>{words.name}</span><input required maxLength={100} autoComplete="name" value={name} onChange={e => setName(e.target.value)} className="w-full rounded-lg border p-3 text-slate-900" /></label>
      </>}
      <label className="block space-y-1"><span>{words.email}</span><input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full rounded-lg border p-3 text-slate-900" /></label>
      {mode !== 'reset' && <label className="block space-y-1"><span>{words.password} {mode === 'signup' && words.passwordLength}</span><input required minLength={mode === 'signup' ? 12 : 1} maxLength={128} type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} className="w-full rounded-lg border p-3 text-slate-900" /></label>}
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {notice && <p role="status" className="text-green-800">{notice}</p>}
      <button disabled={busy} className="rounded-lg bg-slate-900 px-4 py-2 text-white disabled:opacity-50">{busy ? words.busy : mode === 'signup' ? words.create : mode === 'reset' ? words.request : words.signin}</button>
      <div className="flex flex-wrap gap-4 text-sm">
        {mode !== 'reset' && <button type="button" className="underline" onClick={() => { setMode(mode === 'signup' ? 'signin' : 'signup'); setError(''); setNotice(''); }}>{mode === 'signup' ? words.existing : words.newAccount}</button>}
        {mode !== 'signup' && process.env.NEXT_PUBLIC_TRANSACTIONAL_EMAIL_ENABLED === 'true' && <button type="button" className="underline" onClick={() => { setMode(mode === 'reset' ? 'signin' : 'reset'); setError(''); setNotice(''); }}>{mode === 'reset' ? words.back : words.forgot}</button>}
      </div>
    </form>
    <footer className="flex flex-wrap gap-4 text-sm">{!android && <a className="underline" href="/">{words.home}</a>}<a className="underline" href={legalRoot + '/datenschutz'}>{words.privacy}</a><a className="underline" href={legalRoot + '/agb'}>{words.terms}</a><a className="underline" href={legalRoot + '/impressum'}>{words.legal}</a></footer>
  </main>;
  const user = session.user;
  const signOut = () => { void auth.signOut(); };
  if (billing) {
    return <BillingWorkspace key={user.id} user={user} onSignOut={signOut} flexibleStarter={flexibleStarter} />;
  }
  return <BetaWorkspace key={user.id} guideTool={guideTool}
    user={user}
    android={android}
    deletionRequested={deletionRequested}
    onSignOut={signOut}
  />;
}

function Header() {
  const locale = useProductLanguage();
  return <header lang={locale} className="flex flex-wrap items-start justify-between gap-3">
    <div><h1 className="text-3xl font-semibold">Motivationsboost</h1><p className="mt-2 text-slate-600">{authCopy[locale].tagline}</p></div>
    <ProductLanguagePicker />
  </header>;
}

const navigationCopy = {
  de: { label: 'Arbeitsbereich', applications: 'Bewerbungen', billing: 'Tarife & Credits' },
  en: { label: 'Workspace', applications: 'Applications', billing: 'Plans & credits' },
  fr: { label: 'Espace de travail', applications: 'Candidatures', billing: 'Offres et crédits' },
  it: { label: 'Area di lavoro', applications: 'Candidature', billing: 'Piani e crediti' },
} as const;

function WorkspaceNavigation({ billing = false }: { billing?: boolean }) {
  const copy = navigationCopy[useProductLanguage()];
  return <nav aria-label={copy.label} className="flex flex-wrap gap-2 border-b pb-3">
    <Link href={applicationWorkspacePath} aria-current={billing ? undefined : 'page'}
      className="rounded-lg px-4 py-2 font-medium hover:bg-slate-200 aria-[current=page]:bg-slate-900 aria-[current=page]:text-white">
      {copy.applications}
    </Link>
    <Link href={billingWorkspacePath} aria-current={billing ? 'page' : undefined}
      className="rounded-lg px-4 py-2 font-medium hover:bg-slate-200 aria-[current=page]:bg-slate-900 aria-[current=page]:text-white">
      {copy.billing}
    </Link>
  </nav>;
}

function BillingWorkspace({ user, onSignOut, flexibleStarter }: { user: BetaUser; onSignOut: () => void; flexibleStarter: boolean }) {
  const locale = useProductLanguage();
  const copy = productDraftCopy[locale];
  return <main lang={locale} className="mx-auto max-w-3xl space-y-6 px-5 py-10">
    <Header />
    <WorkspaceNavigation billing />
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h2 className="text-2xl font-semibold">{navigationCopy[locale].billing}</h2>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <p>{copy.signedIn} {user.name || user.email}</p>
        <button className="underline" onClick={onSignOut}>{copy.signOut}</button>
      </div>
    </div>
    <p className="text-sm">{flexibleStarter ? freeStartCopy[locale].flexibleAnswer : freeStartCopy[locale].answer}</p>
    <WeeklyTestCheckout />
    <SubscriptionCheckout />
  </main>;
}

function InternalNotice() {
  return <aside className="rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950" role="status">
    <strong>Lokaler interner Testmodus.</strong> Verwende nur erfundene Testdaten. Der Brief wird lokal simuliert; es wird kein Text an OpenAI gesendet. Bewerbungen bleiben in diesem Browser gespeichert und werden nicht an einen Server übertragen.
  </aside>;
}

const evidenceLabels = {
  de: ['Belegte Qualifikation', 'Berufserfahrung', 'Bestätigte Fähigkeit', 'Übertragbare Kompetenz', 'Entwicklungsziel', 'Künftige Tätigkeit', 'Unbelegte Angabe'],
  en: ['Documented qualification', 'Work experience', 'Confirmed skill', 'Transferable skill', 'Development goal', 'Future work', 'Unverified information'],
  fr: ['Qualification documentée', 'Expérience professionnelle', 'Compétence confirmée', 'Compétence transférable', 'Objectif de développement', 'Activité future', 'Information non vérifiée'],
  it: ['Qualifica documentata', 'Esperienza professionale', 'Competenza confermata', 'Competenza trasferibile', 'Obiettivo di sviluppo', 'Attività futura', 'Informazione non verificata'],
} as const;
const evidenceCopy = {
  de: ['Belege und Ziele ergänzen', 'Ordne jede Angabe selbst ein. Verwende für belegte Angaben den überprüften Wortlaut aus deinem Dokument.', 'Kategorie', 'Wortlaut', 'Entfernen', 'Angabe hinzufügen'],
  en: ['Add evidence and goals', 'Classify each entry yourself. For documented claims, use the wording you checked in your source document.', 'Category', 'Source wording', 'Remove', 'Add entry'],
  fr: ['Ajouter des preuves et des objectifs', 'Classez chaque élément. Pour un fait documenté, saisissez le texte vérifié dans la pièce originale.', 'Catégorie', 'Texte source', 'Supprimer', 'Ajouter un élément'],
  it: ['Aggiungi prove e obiettivi', 'Classifica ogni voce. Per un fatto documentato, usa il testo verificato nel documento originale.', 'Categoria', 'Testo originale', 'Rimuovi', 'Aggiungi una voce'],
} as const;

function LetterEvidenceFields({ evidence, onChange }: { evidence: EvidenceItem[]; onChange: (items: EvidenceItem[]) => void }) {
  const locale = useProductLanguage();
  const [title, hint, categoryLabel, textLabel, removeLabel, addLabel] = evidenceCopy[locale];
  function update(index: number, item: EvidenceItem) {
    onChange(evidence.map((current, position) => position === index ? item : current));
  }
  return <details className="space-y-3 rounded-lg border p-3" lang={locale}>
    <summary className="cursor-pointer font-medium">{title}</summary>
    <p className="text-sm">{hint}</p>
    {evidence.map((item, index) => <fieldset className="space-y-2 rounded border p-3" key={index}>
      <label className="block text-sm">{categoryLabel}
        <select className="ml-2 rounded border bg-white p-1 text-slate-900" value={item.kind} onChange={event => {
          const parsed = evidenceItem.shape.kind.safeParse(event.target.value);
          if (parsed.success) update(index, { ...item, kind: parsed.data });
        }}>
          {evidenceKinds.map((kind, position) => <option key={kind} value={kind}>{evidenceLabels[locale][position]}</option>)}
        </select>
      </label>
      <label className="block text-sm">{textLabel}
        <textarea className="block w-full rounded border p-2 text-slate-900" value={item.text} minLength={8} maxLength={1200} onChange={event => update(index, { ...item, text: event.target.value })} />
      </label>
      <button type="button" className="underline" onClick={() => onChange(evidence.filter((_, position) => position !== index))}>{removeLabel}</button>
    </fieldset>)}
    {evidence.length < 12 && <button type="button" className="underline" onClick={() => onChange([...evidence, { kind: 'unverified', text: '' }])}>{addLabel}</button>}
  </details>;
}

function BetaWorkspace({ user, onSignOut, internal = false, android = false, deletionRequested = false, guideTool }: {
  user: BetaUser;
  onSignOut: () => void;
  internal?: boolean;
  android?: boolean;
  deletionRequested?: boolean; guideTool?: GuideId;
}) {
  const workspacePath = android ? '/android' : '/app';
  const legalRoot = android ? '/android' : '';
  const draftKey = `letter:${user.id}`;
  const [values, setValues] = useState(emptyDraft);
  const language = useProductLanguage();
  const copy = productDraftCopy[language];
  const reviewCopy = applicationReviewCopy[language];
  const [outputLanguage, setOutputLanguage] = useState<ProductLocale>();
  const documentLanguage = outputLanguage ?? language;
  const legalLabels = legalCopy[language];
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [letter, setLetter] = useState('');
  const [draftReady, setDraftReady] = useState(false);
  useEffect(() => {
    if (!guideTool || !draftReady) return;
    const target = document.getElementById(guideWorkspaceAnchors[guideTool]);
    const details = target?.closest('details');
    if (details) details.open = true;
    target?.scrollIntoView();
  }, [guideTool, draftReady]);
  const [draftError, setDraftError] = useState<'loadFailed' | 'saveFailed'>();
  const [exportError, setExportError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [allowExternalProcessing, setAllowExternalProcessing] = useState(false);
  const [quote, setQuote] = useState<CreditQuote | null>(null);
  const [quoteVersion, setQuoteVersion] = useState(0);
  const creditText = creditCopy[language];
  const review = letterReviewCopy[language];
  const styleHints = letterStyleHints(letter, language);
  if (letter && (!values.action.trim() || !values.result.trim())) styleHints.push(review.missingDetails);
  const creditReady = Boolean(quote?.available && quote.cost === letterCredits && (quote.balance ?? 0) >= letterCredits);
  const [reviewNotice, setReviewNotice] = useState<ApplicationReview>(defaultApplicationReview);
  const [applicationEmail, setApplicationEmail] = useState('');
  const [emailCopyStatus, setEmailCopyStatus] = useState<'copied' | 'copyFailed'>();
  const noticeText = reviewNoticeText(reviewNotice, documentLanguage);
  const reviewEditor = {
    locale: language, documentLanguage, value: reviewNotice, onChange: setReviewNotice,
    documents: { letter, cv: values.cv, email: applicationEmail },
  };
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(deletionRequested);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const deleteCopy = authCopy[language];
  const emailDeletionEnabled = process.env.NEXT_PUBLIC_TRANSACTIONAL_EMAIL_ENABLED === 'true';

  useEffect(() => {
    if (internal) return;
    const controller = new AbortController();
    void fetch('/api/v2/letter', { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Credit quote unavailable');
        return await response.json() as CreditQuote;
      })
      .then(data => { if (!controller.signal.aborted) setQuote(data); })
      .catch(() => { if (!controller.signal.aborted) setQuote(null); });
    return () => controller.abort();
  }, [internal, quoteVersion, user.id]);

  useEffect(() => {
    let active = true;
    void readLocalRecord(draftKey).then(stored => {
      if (!active) return;
      const draft = restoredDraft(stored);
      setValues(draft.values);
      setEvidence(draft.evidence);
      setLetter(draft.letter);
      setOutputLanguage(draft.outputLanguage);
      setReviewNotice(draft.reviewNotice ?? defaultApplicationReview);
      setApplicationEmail(draft.applicationEmail ?? '');
      setDraftReady(true);
    }, () => {
      if (active) setDraftError('loadFailed');
    });
    return () => { active = false; };
  }, [draftKey]);

  useEffect(() => {
    if (!draftReady) return;
    let active = true;
    void updateLocalRecord(draftKey, () => ({ values, letter, evidence, outputLanguage, reviewNotice, applicationEmail })).catch(() => {
      if (active) setDraftError('saveFailed');
    });
    return () => { active = false; };
  }, [applicationEmail, draftKey, draftReady, evidence, letter, outputLanguage, reviewNotice, values]);
  async function downloadApplicationDocument(kind: ReviewDocumentKind, text: string, format: ApplicationDocumentFormat) {
    setExportError('');
    setExporting(true);
    try {
      const blob = await createApplicationDocument(reviewForDocument(text, kind, reviewNotice, documentLanguage), format);
      if (reviewNotice.active && reviewNotice.enabled.includes(kind) && noticeText) recordProductEvent('review_export');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = { letter: 'motivationsschreiben', cv: 'lebenslauf', email: 'bewerbungs-email' }[kind] + '.' + format;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setExportError(error instanceof UnsupportedApplicationPdf ? copy.unsupportedPdf : copy.downloadFailed);
    } finally {
      setExporting(false);
    }
  }
  async function copyApplicationEmail() {
    try {
      await navigator.clipboard.writeText(reviewForDocument(applicationEmail, 'email', reviewNotice, documentLanguage));
      setEmailCopyStatus('copied');
    } catch {
      setEmailCopyStatus('copyFailed');
    }
  }
  async function generate(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      const validated = letterDraftInput.safeParse({ ...values, language: documentLanguage, evidence: evidence.filter(item => item.text.trim()) });
      if (!validated.success) throw new Error(copy.incomplete);
      if (!internal && !allowExternalProcessing) {
        setLetter(guidedLetter(validated.data));
        setMessage(copy.localDone);
        return;
      }
      if (!internal && !creditReady) throw new Error(creditText.low);
      const requestInput = internal ? validated.data : prepareExternalDraftInput(validated.data);
      const res = await fetch('/api/v2/letter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ ...requestInput, allowExternalProcessing, ...(internal ? {} : { confirmedCreditCost: letterCredits }) }),
      });
      const data = await res.json() as { error?: string; code?: string; letter?: string; mode?: string; quota?: { used: number; limit: number } };
      if (!res.ok || !data.letter) throw new Error(data.code === 'insufficient_credits' ? creditText.low : data.code === 'budget_unavailable' ? review.budget : (language === 'de' ? data.error : undefined) || copy.generateFailed);
      setLetter(data.letter);
      if (data.mode === 'guided-template') setMessage(copy.templateDone);
      else if (data.mode === 'evidence-template') setMessage(copy.evidenceFallback);
      else if (data.quota) setMessage(`${data.quota.used} von ${data.quota.limit} Aktionen genutzt.${internal ? ' (simuliert)' : ''}`);
    } catch (error) { setMessage(error instanceof Error ? error.message : copy.generateFailed); }
    finally {
      if (!internal && allowExternalProcessing) {
        setAllowExternalProcessing(false);
        setQuote(null);
        setQuoteVersion(version => version + 1);
      }
      setBusy(false);
    }
  }
  return <main lang={language} className="mx-auto max-w-3xl space-y-6 px-5 py-10">
    <Header />
    {internal && <InternalNotice />}
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p>{copy.signedIn} {user.name || user.email}</p>
      <div className="flex flex-wrap gap-4">
        <a className="underline" href="/api/v2/account/export">{copy.exportAccount}</a>
        <button type="button" className="underline" aria-expanded={deletingAccount} onClick={() => setDeletingAccount(value => !value)}>{deleteCopy.deleteAccount}</button>
        <button className="underline" onClick={onSignOut}>{copy.signOut}</button>
      </div>
    </div>
    {deletingAccount && <form className="space-y-3 rounded-xl border p-5" onSubmit={async event => {
      event.preventDefault();
      if (deleteBusy) return;
      const input = event.currentTarget;
      const password = new FormData(input).get('password');
      if (typeof password !== 'string' || !password) return;
      setDeleteBusy(true);
      try {
        const response = await fetch('/api/auth/delete-user', { method: 'POST', headers: { 'Content-Type': 'application/json', [productLanguageHeader]: language }, body: JSON.stringify({ password, callbackURL: workspacePath }) });
        if (!response.ok) throw new Error(deleteCopy.deleteFailed);
        const result = await response.json() as { message?: string };
        if (result.message === 'User deleted') { window.location.assign(workspacePath); return; }
        setDeletingAccount(false);
        setMessage(deleteCopy.deleteSent);
      } catch { setMessage(deleteCopy.deleteFailed); }
      finally { input.reset(); setDeleteBusy(false); }
    }}>
      <p>{emailDeletionEnabled ? deleteCopy.deleteEmailInfo : deleteCopy.deleteDirectInfo}</p>
      <label className="block space-y-1">
        <span>{deleteCopy.password}</span>
        <input className="block w-full rounded-lg border p-3 text-slate-900" type="password" name="password" autoComplete="current-password" required maxLength={128} />
      </label>
      <div className="flex flex-wrap gap-4">
        <button disabled={deleteBusy} className="rounded-lg border px-4 py-2">{emailDeletionEnabled ? deleteCopy.deleteRequest : deleteCopy.deleteAccount}</button>
        <button type="button" disabled={deleteBusy} className="underline" onClick={() => setDeletingAccount(false)}>{deleteCopy.deleteCancel}</button>
      </div>
    </form>}
    {!internal && !android && <WorkspaceNavigation />}
    <label className="block text-sm">{outputLanguageLabels[language][0]}
      <select className="ml-2 max-w-full rounded border p-1" value={outputLanguage ?? ''} onChange={event => {
        const selected = event.target.value;
        setOutputLanguage(isProductLocale(selected) ? selected : undefined);
      }}>
        <option value="">{outputLanguageLabels[language][1]}</option>
        {productLocales.map(locale => <option key={locale} value={locale} lang={locale}>{outputLanguageNames[locale]}</option>)}
      </select>
    </label>
    {internal && draftReady && <ApplicationReviewSettings {...reviewEditor} />}
    {!internal && draftReady && <CareerWorkspace key={'career:' + user.id} userId={user.id} language={language}
      documentLanguage={documentLanguage} reviewNotice={reviewNotice} onReviewChange={setReviewNotice}
      profileSettings={<div id="workspace-review"><ApplicationReviewSettings {...reviewEditor} /></div>}
      values={{ ...values, evidence: evidence.filter(item => item.text.trim()) }} paidPass={quote?.paidPass === true} balance={quote?.paidBalance ?? 0}
      starterBalance={quote?.starterBalance ?? 0} starterReady={quote?.starterFlexible === true && quote.available}
      paidExpansion={quote?.paidExpansion === true} showPlans={!android}
      onJob={job => {
        setValues(current => ({ ...current, job }));
        document.getElementById('application-job')?.focus();
      }} onSpend={() => setQuoteVersion(version => version + 1)} />}
    <div id="workspace-cv">
    {!internal && draftReady && <CvStudio key={'cv:' + user.id} language={language} documentLanguage={documentLanguage}
      cvText={values.cv} vacancy={values.job} notice={reviewNotice} onUse={cv => setValues(current => ({ ...current, cv }))} />}
    </div>
    <div id="workspace-applications"><Applications userId={user.id} internal={internal} /></div>
    <div id="workspace-documents"><LocalDocuments userId={user.id} onUseEvidence={item => {
      if (evidence.length >= 12 || evidence.some(current => current.text === item.text)) return false;
      setEvidence([...evidence, item]);
      return true;
    }} onUseText={text => {
      const next = [values.cv.trim(), text.trim()].filter(Boolean).join('\n\n');
      if (next.length > 12000) {
        setMessage(copy.textTooLong);
        return;
      }
      setValues(current => ({ ...current, cv: next }));
      setMessage(copy.textCopied);
    }} /></div>
    <form id="workspace-letter" onSubmit={generate} className="space-y-4">
      <p className="text-sm">{copy.saveNotice}</p>
      {draftError && <p role="alert">{copy[draftError]}</p>}
      {fields.map(id => <div key={id} className="space-y-3">
        {id === 'job' && !internal && <JobPostingImport hasText={Boolean(values.job.trim())} onImport={job => setValues(current => ({ ...current, job }))} />}
        <label className="block space-y-1"><span className="font-medium">{copy[id]}</span>
          {id === 'motivation' && <span className="block text-sm text-slate-600">{review.connection}</span>}
          {id === 'example' && <span className="block text-sm text-slate-600">{review.situation}</span>}<textarea id={id === 'job' ? 'application-job' : undefined} required maxLength={id === 'cv' || id === 'job' ? 12000 : id === 'example' ? 2000 : 1500} rows={id === 'cv' || id === 'job' ? 6 : 3} value={values[id]} onChange={event => setValues({ ...values, [id]: event.target.value })} className="w-full rounded-lg border border-slate-300 p-3 text-slate-900" /></label>
        {id === 'cv' && <ApplicationReviewEditor {...reviewEditor} kind="cv" />}
        {id === 'example' && details.map(detail => <label key={detail} className="block space-y-1">
          <span className="font-medium">{review[detail]}</span>
          <textarea rows={2} maxLength={700} value={values[detail]}
            onChange={event => setValues(current => ({ ...current, [detail]: event.target.value }))}
            className="w-full rounded-lg border border-slate-300 p-3 text-slate-900" />
        </label>)}
      </div>)}
      <LetterEvidenceFields evidence={evidence} onChange={setEvidence} />
      {!internal && <div className="space-y-2 rounded border p-3 text-sm">
        <p><strong>{creditText.cost} {letterCredits} Credits.</strong> {creditText.balance} {quote?.balance ?? '–'}.</p>
        {(quote?.starterBalance ?? 0) > 0 && <p>{review.starter.replace('{n}', String(quote?.starterBalance))}</p>}
        <p>{creditText.noTopUp}</p>
        {!creditReady && <p>{quote?.available ? creditText.low : creditText.unavailable}</p>}
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1" disabled={busy || !creditReady} checked={allowExternalProcessing} onChange={event => setAllowExternalProcessing(event.target.checked)} />
          <span>{creditText.consent}</span>
        </label>
      </div>}
      <button disabled={busy || (allowExternalProcessing && !creditReady)} className="rounded-lg bg-slate-900 px-5 py-3 text-white disabled:opacity-50">{busy ? copy.creating : allowExternalProcessing ? `${creditText.action} · ${letterCredits} Credits` : copy.create}</button>
      <button type="button" className="ml-3 underline" onClick={() => {
        if (window.confirm(copy.confirmDelete)) {
          setValues(emptyDraft);
          setEvidence([]);
          setLetter('');
        }
      }}>{copy.deleteDraft}</button>
    </form>
    {message && <p role="status">{message}</p>}
    {letter && <section className="space-y-3 rounded-xl border p-5"><h2 className="text-xl font-semibold">{copy.draft}</h2><p className="text-sm text-slate-600">{copy.editIntro}</p><textarea aria-label={copy.edit} rows={18} className="w-full rounded-lg border border-slate-300 p-3 text-slate-900" value={letter} onChange={event => setLetter(event.target.value)} />
      <ApplicationReviewEditor {...reviewEditor} kind="letter" />
      {reviewNotice.active && reviewNotice.enabled.includes('letter') && noticeText && <div className="space-y-1"><p className="text-sm font-medium">{copy.previewNotice}</p><p lang={reviewNotice.language ?? documentLanguage} className="whitespace-pre-wrap text-sm">{noticeText}</p></div>}
      {styleHints.length > 0 && <aside className="rounded-lg border border-amber-300 p-3 text-sm">
        <h3 className="font-medium">{review.heading}</h3>
        <ul className="list-disc space-y-1 pl-5">{styleHints.map((hint, index) => <li key={index}>{hint}</li>)}</ul>
      </aside>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={exporting} onClick={() => void downloadApplicationDocument('letter', letter, 'txt')} className="rounded-lg border px-4 py-2">{copy.downloadText}</button>
        <button type="button" disabled={exporting} onClick={() => void downloadApplicationDocument('letter', letter, 'pdf')} className="rounded-lg border px-4 py-2">{copy.downloadPdf}</button>
        <button type="button" disabled={exporting} onClick={() => void downloadApplicationDocument('letter', letter, 'docx')} className="rounded-lg border px-4 py-2">{copy.downloadWord}</button>
      </div>
</section>}
    <section className="space-y-4 rounded-xl border p-5" aria-label={reviewCopy.exports}>
      <h2 className="text-xl font-semibold">{reviewCopy.exports}</h2>
      <div className="space-y-2">
        <h3 className="font-medium">{reviewCopy.kinds[1]}</h3>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={exporting || !values.cv.trim()} onClick={() => void downloadApplicationDocument('cv', values.cv, 'pdf')} className="rounded-lg border px-4 py-2">{reviewCopy.kinds[1]} · {copy.downloadPdf}</button>
          <button type="button" disabled={exporting || !values.cv.trim()} onClick={() => void downloadApplicationDocument('cv', values.cv, 'docx')} className="rounded-lg border px-4 py-2">{reviewCopy.kinds[1]} · {copy.downloadWord}</button>
        </div>
      </div>
      <label className="block">{reviewCopy.email}<textarea className="block w-full rounded border p-2" rows={5} maxLength={12000}
        value={applicationEmail} onChange={event => { setApplicationEmail(event.target.value); setEmailCopyStatus(undefined); }} /></label>
      <ApplicationReviewEditor {...reviewEditor} kind="email" />
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!applicationEmail.trim()} onClick={() => void copyApplicationEmail()} className="rounded-lg border px-4 py-2">{reviewCopy.copyEmail}</button>
        <button type="button" disabled={exporting || !applicationEmail.trim()} onClick={() => void downloadApplicationDocument('email', applicationEmail, 'pdf')} className="rounded-lg border px-4 py-2">{reviewCopy.kinds[2]} · {copy.downloadPdf}</button>
        <button type="button" disabled={exporting || !applicationEmail.trim()} onClick={() => void downloadApplicationDocument('email', applicationEmail, 'docx')} className="rounded-lg border px-4 py-2">{reviewCopy.kinds[2]} · {copy.downloadWord}</button>
      </div>
      {emailCopyStatus && <p role="status">{reviewCopy[emailCopyStatus]}</p>}
    </section>
    {exportError && <p role="alert">{exportError}</p>}
    <WorkspaceBackup userId={user.id} />
    <footer className="flex flex-wrap gap-4 border-t pt-5 text-sm">{!android && <a className="underline" href="/about">{copy.about}</a>}<a className="underline" href={legalRoot + '/datenschutz'}>{deleteCopy.privacy}</a><a className="underline" href={legalRoot + '/agb'}>{legalLabels.agb}</a><a className="underline" href={legalRoot + '/impressum'}>{legalLabels.impressum}</a></footer>
  </main>;
}
