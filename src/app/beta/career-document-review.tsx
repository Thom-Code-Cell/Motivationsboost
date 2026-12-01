'use client';

import { useMemo, useState } from 'react';
import { useProductLanguage } from '@/components/product-language';
import { analyseCareerDocuments, type CareerFact } from '@/lib/career-document-analysis';
import type { EvidenceItem } from '@/lib/letter-evidence';
import type { LocalDocument } from '@/lib/local-vault';

const copy = {
  de: {
    title: 'Unterlagen strukturiert auswerten', detail: 'Die Auswertung läuft auf diesem Gerät. Prüfe jeden Auszug am Original, bevor du ihn bestätigst.',
    extract: 'Lesbare Unterlagen auswerten', working: 'Unterlagen werden gelesen', failed: 'Bitte separat prüfen',
    conflicts: 'Abweichende Zeitangaben prüfen', noEvidence: 'Noch keine belegbaren Angaben erkannt.',
    missing: 'In den ausgewerteten Auszügen noch offen', fromDocument: 'Aus einem Nachweisdokument', fromCv: 'Angabe aus dem Lebenslauf',
    use: 'Geprüften Nachweis übernehmen', added: 'Der Auszug wurde als Nachweis zum Bewerbungsentwurf hinzugefügt.',
    notAdded: 'Dieser Nachweis ist bereits vorhanden oder die Liste ist voll.',
    fields: { experience: 'Berufserfahrung', education: 'Ausbildung und Qualifikationen', skills: 'Kompetenzen', languages: 'Sprachen' },
  },
  en: {
    title: 'Review information from documents', detail: 'Analysis runs on this device. Check each excerpt against its source before confirming it.',
    extract: 'Analyse readable documents', working: 'Reading documents', failed: 'Review separately',
    conflicts: 'Review conflicting dates', noEvidence: 'No supported details detected yet.', missing: 'Details still missing from the analysed excerpts',
    fromDocument: 'From a supporting document', fromCv: 'Statement from the CV', use: 'Use checked evidence',
    added: 'The excerpt was added to your application draft as evidence.', notAdded: 'This evidence already exists or the list is full.',
    fields: { experience: 'Work experience', education: 'Education and qualifications', skills: 'Skills', languages: 'Languages' },
  },
  fr: {
    title: 'Analyser les informations des documents', detail: 'L’analyse se fait sur cet appareil. Vérifiez chaque extrait dans son document avant de le confirmer.',
    extract: 'Analyser les documents lisibles', working: 'Lecture des documents', failed: 'À vérifier séparément',
    conflicts: 'Vérifier les dates contradictoires', noEvidence: 'Aucun élément probant détecté pour le moment.', missing: 'Éléments manquants dans les extraits analysés',
    fromDocument: 'Issu d’un justificatif', fromCv: 'Déclaration tirée du CV', use: 'Utiliser le justificatif vérifié',
    added: 'L’extrait a été ajouté au brouillon comme justificatif.', notAdded: 'Ce justificatif existe déjà ou la liste est pleine.',
    fields: { experience: 'Expérience professionnelle', education: 'Formation et qualifications', skills: 'Compétences', languages: 'Langues' },
  },
  it: {
    title: 'Analizza le informazioni nei documenti', detail: 'L’analisi avviene sul dispositivo. Controlla ogni estratto nell’originale prima di confermarlo.',
    extract: 'Analizza i documenti leggibili', working: 'Lettura dei documenti', failed: 'Da verificare separatamente',
    conflicts: 'Verifica le date discordanti', noEvidence: 'Per ora non è stato rilevato alcun riscontro.', missing: 'Informazioni mancanti negli estratti analizzati',
    fromDocument: 'Da un documento giustificativo', fromCv: 'Dichiarazione tratta dal CV', use: 'Utilizza il riscontro verificato',
    added: 'L’estratto è stato aggiunto come riscontro alla bozza.', notAdded: 'Il riscontro esiste già o l’elenco è pieno.',
    fields: { experience: 'Esperienza lavorativa', education: 'Formazione e qualifiche', skills: 'Competenze', languages: 'Lingue' },
  },
} as const;

const mapping = { experience: 'experience', education: 'qualification', skills: 'confirmedSkill', languages: 'confirmedSkill' } as const;

export function CareerDocumentReview({ documents, extracting, failed, onExtract, onUseEvidence }: {
  documents: LocalDocument[]; extracting: boolean; failed: string[]; onExtract: () => void; onUseEvidence: (item: EvidenceItem) => boolean;
}) {
  const t = copy[useProductLanguage()];
  const review = useMemo(() => analyseCareerDocuments(documents), [documents]);
  const [status, setStatus] = useState('');
  const supported = documents.filter(item => ['Lebenslauf', 'Arbeitszeugnis', 'Diplom oder Zertifikat'].includes(item.category));
  if (!supported.length) return null;
  function quote(fact: CareerFact) {
    return <><blockquote className="border-l-2 pl-2 break-words">{fact.quote}</blockquote>
      <p className="text-sm break-words">{fact.source} · {fact.line} · {fact.origin === 'document' ? t.fromDocument : t.fromCv}</p></>;
  }
  return <details className="space-y-3 rounded-lg border p-4">
    <summary className="cursor-pointer font-semibold">{t.title}</summary>
    <p className="text-sm">{t.detail}</p>
    <button className="rounded border px-3 py-1" type="button" disabled={extracting || supported.every(item => item.extractedText?.trim())}
      onClick={onExtract}>{t.extract}</button>
    {extracting && <p role="status">{t.working}</p>}
    {!!failed.length && <p role="status" className="break-words">{t.failed} · {failed.join(', ')}</p>}
    {!!review.conflicts.length && <div role="alert" className="space-y-2 rounded border border-amber-500 p-3">
      <h3 className="font-semibold">{t.conflicts}</h3>
      {review.conflicts.map(group => <ul className="space-y-2" key={group[0].id}>{group.map(fact => <li key={fact.id}>{quote(fact)}</li>)}</ul>)}
    </div>}
    {review.facts.length === 0 && <p>{t.noEvidence}</p>}
    {Object.entries(t.fields).map(([field, label]) => {
      const matches = review.facts.filter(fact => fact.field === field);
      return matches.length ? <details className="space-y-2 rounded border p-3" key={field}>
        <summary className="cursor-pointer">{label} · {matches.length}</summary>
        <ul className="space-y-3">{matches.map(fact => <li key={fact.id} className="space-y-1">
          {quote(fact)}
          {fact.origin === 'document' && fact.quote.length >= 8 && <button type="button" className="underline"
            onClick={() => setStatus(onUseEvidence({ kind: mapping[fact.field], text: fact.quote }) ? t.added : t.notAdded)}>{t.use}</button>}
        </li>)}</ul>
      </details> : null;
    })}
    {!!review.missing.length && <p className="text-sm">{t.missing} · {review.missing.map(field => t.fields[field]).join(', ')}</p>}
    {status && <p role="status">{status}</p>}
  </details>;
}
