import { describe, expect, it } from 'vitest';
import { addCareerConversation, careerChatHistory, readCareerMemory, selectCareerSummaries } from '@/lib/career-memory';
import { analyseCareerDocuments } from '@/lib/career-document-analysis';
import { matchesJobRadius, rankCareerJobs } from '@/lib/career-assistant';

describe('personal career evidence and memory', () => {
  it('selects relevant older user statements and lets the user share nothing', () => {
    const old = { role: 'user' as const, text: 'Meine SAP-Zertifizierung gilt bis 2028.' };
    const messages = [old, ...Array.from({ length: 39 }, (_, index) =>
      ({ role: 'assistant' as const, text: 'Interviewantwort ' + index }))];
    const populated = { ...readCareerMemory(undefined), messages };
    expect(careerChatHistory(populated.messages, 'Was hilft mir mit SAP?', true)[0]).toEqual(old);
    const updated = addCareerConversation(populated, { role: 'user', text: 'Kontext' }, { role: 'assistant', text: 'Antwort' });
    expect(updated.messages).toHaveLength(40);
    expect(selectCareerSummaries(readCareerMemory(updated), 'Frage zur SAP Ausbildung')).toEqual([old.text]);
    expect(careerChatHistory(updated.messages, 'Meine Frage', false)).toEqual([{ role: 'user', text: 'Meine Frage' }]);
  });

  it('keeps quotes and provenance, marks date conflicts and ignores unrelated documents', () => {
    const result = analyseCareerDocuments([
      { id: 'cv', name: 'cv.txt', category: 'Lebenslauf', extractedText: 'Berufserfahrung\n2019–2022 Serviceleitung Muster AG\nSprachen: Deutsch C2' },
      { id: 'reference', name: 'zeugnis.txt', category: 'Arbeitszeugnis', extractedText: 'Berufserfahrung\n2020–2022 Serviceleitung Muster AG' },
      { id: 'diploma', name: 'diplom.txt', category: 'Diplom oder Zertifikat', extractedText: 'Diplom als Betriebswirtin' },
      { id: 'vacancy', name: 'inserat.txt', category: 'Sonstige Bewerbungsunterlage', extractedText: 'Qualifikationen: MBA erforderlich' },
    ]);
    expect(result.conflicts).toHaveLength(1);
    expect(result.facts).toHaveLength(4);
    expect(result.facts.find(item => item.source === 'diplom.txt')).toMatchObject({ origin: 'document', line: 1, field: 'education' });
    expect(result.missing).toEqual(['skills']);
  });

  it('applies the geographic filter independently of the text and rejects unknown locations', () => {
    const job = { title: 'Serviceleitung', employer: 'Muster AG', location: 'Bern, BE, CH', description: '', url: 'https://example.test/1' };
    expect(matchesJobRadius(job, { city: 'Bern', km: 10 })).toBe(true);
    expect(matchesJobRadius(job, { city: 'Zürich', km: 50 })).toBe(false);
    expect(rankCareerJobs([job, { ...job, location: 'Schweiz', url: 'https://example.test/2' }], '', '', '', { city: 'Bern', km: 10 }))
      .toMatchObject([{ job: { url: job.url } }]);
  });
});
