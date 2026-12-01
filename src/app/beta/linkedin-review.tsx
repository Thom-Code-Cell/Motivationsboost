'use client';

import { useState } from 'react';
import { analyseLinkedInArchive } from '@/lib/linkedin-archive';
import { recognizeDocumentText } from '@/lib/local-ocr';
import { maximumLocalFileBytes } from '@/lib/local-vault';
import type { ProductLocale } from '@/lib/product-locale';

const copy = {
  de: ['LinkedIn-Profil prüfen', 'Die ZIP-Datei bleibt auf diesem Gerät. Es werden nur Profil, Positionen, Kompetenzen, Ausbildung und Zertifikate gelesen.', 'LinkedIn-Datenexport (ZIP)', 'Das Archiv konnte nicht als LinkedIn-Profildaten gelesen werden.', 'Schlagzeile', 'Info', 'Berufserfahrung', 'Kompetenzen', 'Ausbildung', 'Zertifikate', 'Im Export fehlt ein Eintrag in diesem Bereich.', 'Keine Tätigkeitsbeschreibung', 'Auszüge für eine LinkedIn-Beratung im Chat vorbereiten', 'Als Entwurf bearbeiten und kopieren', 'Kopieren', 'Kopiert', 'Datei wird ausgewertet'],
  en: ['Review your LinkedIn profile', 'The ZIP stays on this device. Only profile, positions, skills, education and certifications are read.', 'LinkedIn data export (ZIP)', 'The archive could not be read as LinkedIn profile data.', 'Headline', 'About', 'Experience', 'Skills', 'Education', 'Certifications', 'The export has no entry in this section.', 'No position description', 'Prepare excerpts for LinkedIn guidance in chat', 'Edit and copy as a draft', 'Copy', 'Copied', 'Analysing file'],
  fr: ['Examiner le profil LinkedIn', 'Le ZIP reste sur cet appareil. Seuls le profil, les postes, les compétences, la formation et les certifications sont lus.', 'Export LinkedIn (ZIP)', 'Impossible de lire les données du profil LinkedIn dans cette archive.', 'Titre', 'Infos', 'Expérience', 'Compétences', 'Formation', 'Certifications', 'L’export ne contient aucune entrée dans cette rubrique.', 'Aucune description du poste', 'Préparer les extraits pour un conseil LinkedIn dans le chat', 'Modifier et copier le brouillon', 'Copier', 'Copié', 'Analyse du fichier'],
  it: ['Esamina il profilo LinkedIn', 'Il file ZIP resta sul dispositivo. Vengono letti solo profilo, posizioni, competenze, istruzione e certificazioni.', 'Esportazione LinkedIn (ZIP)', 'Impossibile leggere i dati del profilo LinkedIn nell’archivio.', 'Titolo', 'Informazioni', 'Esperienza', 'Competenze', 'Istruzione', 'Certificazioni', 'Nessuna voce in questa sezione dell’esportazione.', 'Nessuna descrizione della posizione', 'Prepara gli estratti per la consulenza LinkedIn in chat', 'Modifica e copia la bozza', 'Copia', 'Copiato', 'Analisi del file'],
} as const;
const screenshotLanguages = { de: 'deu', en: 'eng', fr: 'fra', it: 'ita' } as const;
const workflow = {
  de: {
    screenshot: 'Profil-Screenshot (JPG oder PNG)', profile: 'Profiltext oder überprüfte Auszüge',
    goal: 'Zielrolle oder Anlass', task: 'Was möchtest du vorbereiten?',
    reviewImage: 'Prüfe den erkannten Text und entferne private Angaben. Verwende bei Bedarf einen Screenshot in der eingestellten Sprache.',
    imageError: 'Der Screenshot konnte nicht gelesen werden. Verwende ein scharfes JPG oder PNG.',
    actions: [
      ['Profilpositionierung', 'Bewerte die Positionierung und Sichtbarkeit anhand des Profiltexts. Liefere kopierbare Entwürfe für Schlagzeile, Info und Berufserfahrung sowie konkrete Änderungsanweisungen.'],
      ['Kompetenzen und «Im Fokus»', 'Ordne belegte Kompetenzen und Recruiter-Suchbegriffe nach Relevanz. Markiere fehlende Belege und empfehle passende Inhalte für «Im Fokus».'],
      ['Recruiter-Nachricht und Kontaktanfrage', 'Formuliere eine kurze Kontaktanfrage und eine persönliche Recruiter-Nachricht mit belegten Angaben. Nutze Platzhalter für fehlende Namen.'],
      ['LinkedIn-Beitrag', 'Entwirf einen LinkedIn-Beitrag zum angegebenen Anlass mit belegten Angaben und einer kurzen Handlungsaufforderung.'],
    ],
  },
  en: {
    screenshot: 'Profile screenshot (JPG or PNG)', profile: 'Profile text or reviewed excerpts',
    goal: 'Target role or purpose', task: 'What would you like to prepare?',
    reviewImage: 'Review the recognised text and remove private details. Use an image in the selected language where possible.',
    imageError: 'The screenshot could not be read. Use a clear JPG or PNG.',
    actions: [
      ['Profile positioning', 'Assess positioning and visibility from the profile. Provide copy-ready headline, About and experience drafts and tell the user exactly what to edit.'],
      ['Skills and Featured', 'Rank evidenced skills and recruiter search terms by relevance. Identify missing evidence and suggest suitable items for the Featured section.'],
      ['Recruiter message and connection request', 'Draft a brief connection request and a personal recruiter message based on the evidence. Use placeholders for missing names.'],
      ['LinkedIn post', 'Draft a LinkedIn post for the stated purpose using only evidenced claims, with a brief call to action.'],
    ],
  },
  fr: {
    screenshot: 'Capture du profil (JPG ou PNG)', profile: 'Texte du profil ou extraits vérifiés',
    goal: 'Poste visé ou objectif', task: 'Que souhaitez-vous préparer ?',
    reviewImage: 'Vérifiez le texte reconnu et retirez les informations privées. Choisissez si possible une image dans la langue sélectionnée.',
    imageError: 'Impossible de lire la capture. Utilisez un JPG ou PNG net.',
    actions: [
      ['Positionnement du profil', 'Évalue le positionnement et la visibilité du profil. Propose des textes à copier pour le titre, les infos et l’expérience, et indique les modifications à faire.'],
      ['Compétences et Sélection', 'Classe les compétences justifiées et les mots-clés de recrutement par pertinence. Signale les preuves manquantes et suggère des éléments pour la section Sélection.'],
      ['Message à un recruteur et demande de connexion', 'Rédige une invitation courte et un message personnalisé au recruteur à partir des éléments vérifiés. Utilise des champs à compléter pour les noms manquants.'],
      ['Publication LinkedIn', 'Rédige une publication adaptée à l’objectif, avec des éléments vérifiables et une brève invitation à agir.'],
    ],
  },
  it: {
    screenshot: 'Schermata del profilo (JPG o PNG)', profile: 'Testo del profilo o estratti verificati',
    goal: 'Ruolo desiderato o scopo', task: 'Che cosa vuoi preparare?',
    reviewImage: 'Controlla il testo riconosciuto e rimuovi le informazioni private. Se possibile usa un’immagine nella lingua selezionata.',
    imageError: 'Impossibile leggere la schermata. Usa un JPG o PNG nitido.',
    actions: [
      ['Posizionamento del profilo', 'Valuta il posizionamento e la visibilità. Proponi testi da copiare per titolo, informazioni ed esperienza e indica le modifiche da apportare.'],
      ['Competenze e In primo piano', 'Ordina le competenze documentate e le parole chiave per i recruiter. Segnala le prove mancanti e suggerisci contenuti per In primo piano.'],
      ['Messaggio al recruiter e richiesta di contatto', 'Scrivi una richiesta breve e un messaggio personale per il recruiter in base ai fatti. Usa segnaposto per i nomi mancanti.'],
      ['Post LinkedIn', 'Scrivi un post adatto allo scopo, basato sui fatti e con un breve invito all’azione.'],
    ],
  },
} as const;

export function LinkedInReview({ language, onDraft }: { language: ProductLocale; onDraft: (text: string) => void }) {
  const t = copy[language];
  const guide = workflow[language];
  const [result, setResult] = useState<Awaited<ReturnType<typeof analyseLinkedInArchive>>>();
  const [editor, setEditor] = useState('');
  const [profile, setProfile] = useState('');
  const [goal, setGoal] = useState('');
  const [task, setTask] = useState(0);
  const [imageError, setImageError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [copied, setCopied] = useState(false);

  async function inspect(file: File) {
    setBusy(true);
    setError(false);
    setImageError(false);
    setCopied(false);
    setResult(undefined);
    setEditor('');
    try {
      const data = await analyseLinkedInArchive(file);
      setResult(data);
      const details = [data.headline, data.summary, ...data.positions.slice(0, 6).map(item =>
        [item.title, item.company, item.description.slice(0, 220)].filter(Boolean).join(' · ')),
      ...data.skills.slice(0, 8), ...data.education.slice(0, 4), ...data.certificates.slice(0, 4)];
      setProfile(details.filter(Boolean).join('\n').slice(0, 3000));
      setEditor([data.headline || data.positions[0]?.title, data.summary].filter(Boolean).join('\n\n'));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  async function readScreenshot(file: File) {
    setImageError(false);
    setError(false);
    setBusy(true);
    try {
      if (!/\.(jpe?g|png)$/i.test(file.name) || file.size > maximumLocalFileBytes) throw new Error('Unsupported screenshot');
      const text = await recognizeDocumentText(file, file.name, screenshotLanguages[language], () => {});
      if (!text) throw new Error('No recognised text');
      setProfile(text.slice(0, 3000));
    } catch {
      setImageError(true);
    } finally {
      setBusy(false);
    }
  }

  return <details className="space-y-3 rounded border p-4">
    <summary className="cursor-pointer font-semibold">{t[0]}</summary>
    <p className="text-sm">{t[1]}</p>
    <label className="block text-sm">{t[2]}<input type="file" accept=".zip,application/zip" className="block max-w-full" disabled={busy}
      onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void inspect(file); }} /></label>
    <label className="block text-sm">{guide.screenshot}<input type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" className="block max-w-full" disabled={busy}
      onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void readScreenshot(file); }} /></label>
    {imageError && <p role="alert">{guide.imageError}</p>}
    {busy && <p role="status">{t[16]}</p>}{error && <p role="alert">{t[3]}</p>}
    {result &&
      <dl className="space-y-2 text-sm break-words">
        <dt className="font-medium">{t[4]}</dt><dd>{result.headline || t[10]}</dd>
        <dt className="font-medium">{t[5]}</dt><dd className="whitespace-pre-wrap">{result.summary || t[10]}</dd>
        <dt className="font-medium">{t[6]}</dt><dd>{result.positions.length ? <ul className="list-disc pl-5">
          {result.positions.map((position, index) => <li key={index}>
            {[position.title, position.company, [position.start, position.end].filter(Boolean).join(' – ')].filter(Boolean).join(' · ')}
            {!position.description && <span className="block text-slate-600">{t[11]}</span>}
          </li>)}
        </ul> : t[10]}</dd>
        {[result.skills, result.education, result.certificates].map((items, index) => <div key={index}>
          <dt className="font-medium">{t[7 + index]}</dt><dd>{items.join(', ') || t[10]}</dd>
        </div>)}
      </dl>}
    <p className="text-sm">{guide.reviewImage}</p>
    <label className="block">{guide.profile}<textarea className="block w-full rounded border p-2" rows={4}
      value={profile} maxLength={3000} disabled={busy} onChange={event => setProfile(event.target.value)} /></label>
    <label className="block">{guide.goal}<input className="block w-full rounded border p-2" value={goal}
      maxLength={180} onChange={event => setGoal(event.target.value)} /></label>
    <label className="block">{guide.task}<select className="block max-w-full rounded border p-2" value={task}
      onChange={event => setTask(Number(event.target.value))}>
      {guide.actions.map(([label], index) => <option value={index} key={label}>{label}</option>)}
    </select></label>
    <button type="button" className="rounded border px-3 py-1" disabled={busy || !profile.trim()} onClick={() => {
      const prompt = guide.actions[task][1] + (goal.trim() ? '\n' + guide.goal + ' — ' + goal.trim() : '') + '\n\n' + guide.profile + '\n';
      onDraft(prompt + profile.trim().slice(0, 2400 - prompt.length));
    }}>{t[12]}</button>
    <label className="block">{t[13]}<textarea className="block w-full rounded border p-2" rows={4}
      value={editor} maxLength={3000} disabled={busy} onChange={event => { setEditor(event.target.value); setCopied(false); }} /></label>
    <button type="button" className="rounded border px-3 py-1" disabled={!editor.trim()} onClick={() => {
      void navigator.clipboard.writeText(editor).then(() => setCopied(true), () => setCopied(false));
    }}>{t[14]}</button>
    {copied && <p role="status">{t[15]}</p>}
  </details>;
}
