import { describe, expect, it } from 'vitest';
import { checkIds, guideAlternates, guideIds, guidePath, guidePaths, guides } from '@/lib/career-guides';
import { checkSignals, compareTerms } from '@/lib/guide-checks';
import { guideSecondFaq } from '@/lib/guide-faq';
import { productLocales } from '@/lib/product-locale';
import { sanitizeWebsiteTelemetry } from '@/lib/site-telemetry';

describe('public career guides', () => {
  it('provides 44 unique reciprocal paths with topic-specific examples and FAQs', () => {
    expect(new Set(guidePaths).size).toBe(44);
    for (const locale of productLocales) for (const id of guideIds) {
      expect(guideAlternates(id)[locale]).toMatch(guidePath(locale,id));
      expect(guides[locale][id][3].split('|')).toHaveLength(3);
      expect(guides[locale][id][4]).not.toBe('');
      expect(guideSecondFaq[locale][guideIds.indexOf(id)]).toHaveLength(2);
    }
    expect(checkIds).toHaveLength(6);
  });
  it('reports structural clues and literal word matches without inventing an eligibility decision', () => {
    expect(checkSignals('reference','Aufgaben und Leistung im Jahr 2022')).toEqual([true,true,true]);
    expect(checkSignals('cv','Expérience, formation et compétences')).toEqual([true,true,true]);
    expect(checkSignals('ats','Formation     Expérience\t')).toEqual([true,false,true]);
    expect(compareTerms('Terminplanung\nKundenkontakt','Erfahrung in Terminplanung')[0].matches).toEqual(['terminplanung']);
    expect(compareTerms('Terminplanung\nKundenkontakt','Erfahrung in Terminplanung')[1].matches).toEqual([]);
  });
  it('strips URL parameters on the exact public guide paths and keeps the application private', () => {
    const origin = 'https://motivationsboost.th-analytica.com';
    const guide = guidePath('de','cv');
    expect(sanitizeWebsiteTelemetry({ url: origin+guide+'?form=private' },origin,'')).toEqual({url:origin+guide});
    expect(sanitizeWebsiteTelemetry({ url: origin+'/app?tool=cv' },origin,'')).toBeNull();
  });
});
