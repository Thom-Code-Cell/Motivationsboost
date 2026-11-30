'use client';

import { useState } from 'react';
import { analyseLinkedInArchive } from '@/lib/linkedin-archive';
import type { ProductLocale } from '@/lib/product-locale';

const copy = {
  de: ['LinkedIn-Profil prüfen', 'Die ZIP-Datei bleibt auf diesem Gerät. Es werden nur Profil, Positionen, Kompetenzen, Ausbildung und Zertifikate gelesen.', 'LinkedIn-Datenexport (ZIP)', 'Das Archiv konnte nicht als LinkedIn-Profildaten gelesen werden.', 'Schlagzeile', 'Info', 'Berufserfahrung', 'Kompetenzen', 'Ausbildung', 'Zertifikate', 'Im Export fehlt ein Eintrag in diesem Bereich.', 'Keine Tätigkeitsbeschreibung', 'Auszüge für eine LinkedIn-Beratung im Chat vorbereiten', 'Als Entwurf bearbeiten und kopieren', 'Kopieren', 'Kopiert', 'Datei wird ausgewertet'],
  en: ['Review your LinkedIn profile', 'The ZIP stays on this device. Only profile, positions, skills, education and certifications are read.', 'LinkedIn data export (ZIP)', 'The archive could not be read as LinkedIn profile data.', 'Headline', 'About', 'Experience', 'Skills', 'Education', 'Certifications', 'The export has no entry in this section.', 'No position description', 'Prepare excerpts for LinkedIn guidance in chat', 'Edit and copy as a draft', 'Copy', 'Copied', 'Analysing file'],
  fr: ['Examiner le profil LinkedIn', 'Le ZIP reste sur cet appareil. Seuls le profil, les postes, les compétences, la formation et les certifications sont lus.', 'Export LinkedIn (ZIP)', 'Impossible de lire les données du profil LinkedIn dans cette archive.', 'Titre', 'Infos', 'Expérience', 'Compétences', 'Formation', 'Certifications', 'L’export ne contient aucune entrée dans cette rubrique.', 'Aucune description du poste', 'Préparer les extraits pour un conseil LinkedIn dans le chat', 'Modifier et copier le brouillon', 'Copier', 'Copié', 'Analyse du fichier'],
  it: ['Esamina il profilo LinkedIn', 'Il file ZIP resta sul dispositivo. Vengono letti solo profilo, posizioni, competenze, istruzione e certificazioni.', 'Esportazione LinkedIn (ZIP)', 'Impossibile leggere i dati del profilo LinkedIn nell’archivio.', 'Titolo', 'Informazioni', 'Esperienza', 'Competenze', 'Istruzione', 'Certificazioni', 'Nessuna voce in questa sezione dell’esportazione.', 'Nessuna descrizione della posizione', 'Prepara gli estratti per la consulenza LinkedIn in chat', 'Modifica e copia la bozza', 'Copia', 'Copiato', 'Analisi del file'],
} as const;
const request = {
  de: 'Prüfe diese LinkedIn-Auszüge. Schlage belegbare Verbesserungen für die Schlagzeile, Info und Berufserfahrung vor.',
  en: 'Review these LinkedIn excerpts and suggest evidence-based improvements for the headline, About and experience.',
  fr: 'Analyse ces extraits LinkedIn et propose des améliorations factuelles pour le titre, les infos et l’expérience.',
  it: 'Analizza questi estratti LinkedIn e suggerisci miglioramenti verificabili per titolo, informazioni ed esperienza.',
};

export function LinkedInReview({ language, onDraft }: { language: ProductLocale; onDraft: (text: string) => void }) {
  const t = copy[language];
  const [result, setResult] = useState<Awaited<ReturnType<typeof analyseLinkedInArchive>>>();
  const [editor, setEditor] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [copied, setCopied] = useState(false);

  async function inspect(file: File) {
    setBusy(true);
    setError(false);
    setCopied(false);
    setResult(undefined);
    setEditor('');
    try {
      const data = await analyseLinkedInArchive(file);
      setResult(data);
      setEditor([data.headline || data.positions[0]?.title, data.summary].filter(Boolean).join('\n\n'));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return <details className="space-y-3 rounded border p-4">
    <summary className="cursor-pointer font-semibold">{t[0]}</summary>
    <p className="text-sm">{t[1]}</p>
    <label className="block text-sm">{t[2]}<input type="file" accept=".zip,application/zip" className="block max-w-full" disabled={busy}
      onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void inspect(file); }} /></label>
    {busy && <p role="status">{t[16]}</p>}{error && <p role="alert">{t[3]}</p>}
    {result && <>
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
      </dl>
      <label className="block">{t[13]}<textarea className="block w-full rounded border p-2" rows={4}
        value={editor} maxLength={3000} onChange={event => { setEditor(event.target.value); setCopied(false); }} /></label>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="rounded border px-3 py-1" disabled={!editor.trim()} onClick={() => {
          void navigator.clipboard.writeText(editor).then(() => setCopied(true), () => setCopied(false));
        }}>{t[14]}</button>
        <button type="button" className="rounded border px-3 py-1" onClick={() => {
          const details = [result.headline, result.summary, ...result.positions.slice(0, 6).map(item =>
            [item.title, item.company, item.description.slice(0, 220)].filter(Boolean).join(' · ')),
          ...result.skills.slice(0, 8), ...result.education.slice(0, 4), ...result.certificates.slice(0, 4)];
          onDraft([request[language], ...details.filter(Boolean)].join('\n').slice(0, 2400));
        }}>{t[12]}</button>
      </div>
      {copied && <p role="status">{t[15]}</p>}
    </>}
  </details>;
}
