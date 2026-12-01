import { z } from 'zod/v3';
import { productLocales } from './product-locale';

export const applicationPrivacyNotices = {
  de: 'Hinweis zur Bewerbungsprüfung\nIch bitte darum, meine Bewerbungsunterlagen durch eine verantwortliche Person individuell prüfen zu lassen und Entscheidungen über meine Bewerbung nicht ausschliesslich auf Grundlage automatisierter Verfahren oder KI-gestützter Bewertungssysteme zu treffen.',
  en: 'Request for human review of my application\nI ask that a responsible person review my application documents individually and that decisions about my application not be made solely on the basis of automated processes or AI-assisted assessment systems.',
  fr: 'Demande d’examen humain de ma candidature\nJe demande qu’une personne responsable examine individuellement mon dossier de candidature et que les décisions relatives à ma candidature ne reposent pas exclusivement sur des procédures automatisées ou des systèmes d’évaluation assistés par l’IA.',
  it: 'Richiesta di revisione umana della candidatura\nChiedo che una persona responsabile esamini individualmente i miei documenti di candidatura e che le decisioni sulla mia candidatura non si basino esclusivamente su procedure automatizzate o su sistemi di valutazione assistiti dall’IA.',
} as const;

export type PrivacyNoticeLanguage = keyof typeof applicationPrivacyNotices;
export const reviewDocumentKinds = ['letter', 'cv', 'email'] as const;
export type ReviewDocumentKind = (typeof reviewDocumentKinds)[number];
export const maximumNoticeLength = 1600;

export const applicationReviewSchema = z.object({
  active: z.boolean().default(false),
  language: z.enum(productLocales).optional(),
  enabled: z.array(z.enum(reviewDocumentKinds)).max(reviewDocumentKinds.length),
  customText: z.object({
    de: z.string().max(maximumNoticeLength).optional(), en: z.string().max(maximumNoticeLength).optional(),
    fr: z.string().max(maximumNoticeLength).optional(), it: z.string().max(maximumNoticeLength).optional(),
  }).strict(),
}).strict();

export type ApplicationReview = z.infer<typeof applicationReviewSchema>;
export const defaultApplicationReview: ApplicationReview = { active: false, enabled: ['letter'], customText: {} };

export function reviewNoticeText(preference: ApplicationReview, documentLanguage: PrivacyNoticeLanguage) {
  const language = preference.language ?? documentLanguage;
  const text = preference.customText[language] ?? applicationPrivacyNotices[language];
  return text.replace(/\r\n?/g, '\n').replace(/[^\S\n]/gu, ' ')
    .replace(/[\p{Cc}\p{Cf}]/gu, character => character === '\n' ? '\n' : '').trim();
}

export function appendVisibleReviewNotice(text: string, notice: string): string {
  if (!notice || !text.trim()) return text;
  if (text.includes(notice)) return text;
  return text.trimEnd() + '\n\n' + notice;
}

export function appendApplicationPrivacyNotice(text: string, enabled: boolean, language: PrivacyNoticeLanguage = 'de'): string {
  return appendVisibleReviewNotice(text, enabled ? applicationPrivacyNotices[language] : '');
}

export function reviewForDocument(text: string, kind: ReviewDocumentKind, preference: ApplicationReview, language: PrivacyNoticeLanguage) {
  return appendVisibleReviewNotice(text, preference.active && preference.enabled.includes(kind) ? reviewNoticeText(preference, language) : '');
}
