'use client';

import { useState } from 'react';
import { reviewForDocument, type ApplicationReview } from '@/lib/application-privacy-notice';
import { createApplicationDocument } from '@/lib/application-document-export';
import { analyseCv, buildProfessionalCv, cvFields, cvLabel, cvTemplates, readCvSections, type CvField, type CvTemplate } from '@/lib/professional-cv';
import type { ProductLocale } from '@/lib/product-locale';

const copy = {
  de: ['Lebenslauf und ATS-Prüfung', 'Vorhandenen Lebenslauf in die Vorlage laden', 'Vorlage', 'Chronologisch', 'Kompetenzen im Vordergrund', 'Lesbare Abschnitte prüfen', 'Begriffe aus dem Inserat im Lebenslauf', 'Begriffe zur Überprüfung', 'Ergänze Begriffe nur, wenn du die Erfahrung belegen kannst. Die Prüfung vergleicht sichtbaren Text und simuliert kein bestimmtes ATS.', 'Lange Zeilen lassen sich in kurze Aussagen gliedern.', 'Formatänderungen einzeln prüfen', 'Änderung übernehmen', 'Verwerfen', 'Vorschau', 'In den Bewerbungsentwurf übernehmen', 'Lebenslauf exportieren', 'Der Export war nicht möglich. Verwende Word, falls Zeichen im PDF fehlen.'],
  en: ['CV and ATS review', 'Load the current CV into the template', 'Template', 'Chronological', 'Skills first', 'Check readable sections', 'Vacancy terms found in your CV', 'Terms to review', 'Only add terms you can substantiate. This check compares visible text and does not simulate a specific ATS.', 'Break long lines into short statements.', 'Review formatting changes individually', 'Apply change', 'Dismiss', 'Preview', 'Use in the application draft', 'Export CV', 'Export unavailable. Use Word if the PDF does not support the characters.'],
  fr: ['CV et contrôle ATS', 'Charger le CV actuel dans le modèle', 'Modèle', 'Chronologique', 'Compétences en premier', 'Vérifier la lisibilité des sections', 'Termes de l’offre présents dans le CV', 'Termes à vérifier', 'Ajoutez uniquement les éléments que vous pouvez justifier. Le contrôle compare le texte visible sans simuler un ATS particulier.', 'Scindez les longues lignes en phrases courtes.', 'Examiner les modifications une par une', 'Appliquer la modification', 'Ignorer', 'Aperçu', 'Utiliser dans le brouillon', 'Exporter le CV', 'Export indisponible. Utilisez Word si le PDF ne prend pas en charge les caractères.'],
  it: ['CV e verifica ATS', 'Carica il CV attuale nel modello', 'Modello', 'Cronologico', 'Competenze in primo piano', 'Controlla le sezioni leggibili', 'Termini dell’annuncio presenti nel CV', 'Termini da verificare', 'Aggiungi solo informazioni dimostrabili. Il controllo confronta il testo visibile senza simulare un ATS specifico.', 'Suddividi le righe lunghe in frasi brevi.', 'Esamina le modifiche singolarmente', 'Applica modifica', 'Ignora', 'Anteprima', 'Usa nella bozza', 'Esporta il CV', 'Esportazione non disponibile. Usa Word se il PDF non supporta i caratteri.'],
} as const;

export function CvStudio({ language, documentLanguage, cvText, vacancy, notice, onUse }: {
  language: ProductLocale; documentLanguage: ProductLocale; cvText: string; vacancy: string; notice: ApplicationReview; onUse: (value: string) => void;
}) {
  const t = copy[language];
  const [cv, setCv] = useState(() => readCvSections(''));
  const [dismissed, setDismissed] = useState<Partial<Record<CvField, string>>>({});
  const [template, setTemplate] = useState<CvTemplate>('chronological');
  const [error, setError] = useState(false);
  const [working, setWorking] = useState(false);
  const draft = buildProfessionalCv(cv, template, documentLanguage);
  const preview = draft ? reviewForDocument(draft, 'cv', notice, documentLanguage) : '';
  const assessment = analyseCv(cv, vacancy);

  async function save(format: 'pdf' | 'docx') {
    if (!draft || working) return;
    setWorking(true);
    setError(false);
    try {
      const blob = await createApplicationDocument(preview, format, {
        title: cv.name.trim(), headings: cvFields.map(field => cvLabel(field, documentLanguage)),
        accent: template === 'chronological' ? '233753' : '176151',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Motivationsboost-CV.' + format;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError(true);
    } finally {
      setWorking(false);
    }
  }

  return <details className="space-y-3 rounded border p-4">
    <summary className="cursor-pointer font-semibold">{t[0]}</summary>
    {cvText.trim() && <button type="button" className="rounded border px-3 py-1" onClick={() => { setCv(readCvSections(cvText)); setDismissed({}); }}>{t[1]}</button>}
    <label className="block">{t[2]}<select className="block w-full rounded border p-2" value={template}
      onChange={event => setTemplate(event.target.value as CvTemplate)}>
      {cvTemplates.map((item, index) => <option key={item} value={item}>{t[3 + index]}</option>)}
    </select></label>
    <div className="grid gap-3 sm:grid-cols-2">
      {cvFields.map(field => <label key={field} className="block">{cvLabel(field, language)}
        <textarea className="block w-full rounded border p-2" rows={field === 'experience' ? 5 : 2} maxLength={field === 'experience' ? 4800 : 950}
          value={cv[field]} onChange={event => setCv(old => ({ ...old, [field]: event.target.value }))} />
      </label>)}
    </div>
    {draft && <>
      <section className="space-y-2 rounded border p-3 text-sm">
        <h3 className="font-semibold">{t[5]}</h3>
        {!!assessment.incomplete.length && <p>{assessment.incomplete.map(field => cvLabel(field, language)).join(' · ')}</p>}
        {!!assessment.matched.length && <p>{t[6]} · {assessment.matched.join(', ')}</p>}
        {!!assessment.missing.length && <p>{t[7]} · {assessment.missing.join(', ')}</p>}
        <p>{t[8]}</p>
        {assessment.long && <p>{t[9]}</p>}
      </section>
      {assessment.changes.some(change => dismissed[change.field] !== change.original) && <details className="space-y-2">
        <summary className="cursor-pointer font-medium">{t[10]}</summary>
        {assessment.changes.filter(change => dismissed[change.field] !== change.original).map(change => <div className="space-y-2 rounded border p-2" key={change.field}>
          <p>{cvLabel(change.field, language)}</p>
          <pre className="whitespace-pre-wrap break-words text-sm">{change.corrected}</pre>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="underline" onClick={() => setCv(old => ({ ...old, [change.field]: change.corrected }))}>{t[11]}</button>
            <button type="button" className="underline" onClick={() => setDismissed(old => ({ ...old, [change.field]: change.original }))}>{t[12]}</button>
          </div>
        </div>)}
      </details>}
      <details className="space-y-2"><summary className="cursor-pointer">{t[13]}</summary>
        <div className="whitespace-pre-wrap break-words border p-4">{preview}</div>
      </details>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="rounded border px-3 py-1" disabled={draft.length > 12000} onClick={() => onUse(draft)}>{t[14]}</button>
        {(['pdf', 'docx'] as const).map(format => <button type="button" key={format} className="rounded border px-3 py-1" disabled={working}
          onClick={() => void save(format)}>{t[15]} · {format === 'pdf' ? 'PDF' : 'Word'}</button>)}
      </div>
      {error && <p role="alert">{t[16]}</p>}
    </>}
  </details>;
}
